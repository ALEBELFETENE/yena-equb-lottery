import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import request from "supertest";
import { createServer } from "../_src/server";
import { prisma } from "../_src/config/db";
import { randomService } from "../_src/services/random.service";
import { smsService } from "../_src/services/sms.service";
import { hashPassword } from "../_src/utils/password";

const app = createServer();
const ADMIN_PHONE = "+251911000001";
const ADMIN_PASSWORD = "testpass123";
const BUYER_PHONE = "+251911000002";
let sentOtp: string | null = null;
const PNG_SCREENSHOT = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

async function seedAdmin() {
  return prisma.user.upsert({
    where: { phone: ADMIN_PHONE },
    create: {
      phone: ADMIN_PHONE,
      role: "admin",
      isVerified: true,
      passwordHash: hashPassword(ADMIN_PASSWORD),
    },
    update: {
      role: "admin",
      isVerified: true,
      passwordHash: hashPassword(ADMIN_PASSWORD),
    },
  });
}

async function adminToken() {
  const res = await request(app)
    .post("/api/auth/admin/login")
    .send({ phone: ADMIN_PHONE, password: ADMIN_PASSWORD })
    .expect(200);
  return res.body.token as string;
}

async function buyerToken() {
  await request(app).post("/api/auth/request-otp").send({ phone: BUYER_PHONE }).expect(200);
  if (!sentOtp) throw new Error("Mock SMS did not capture the OTP");
  const res = await request(app)
    .post("/api/auth/verify-otp")
    .send({ phone: BUYER_PHONE, code: sentOtp })
    .expect(200);
  sentOtp = null;
  return res.body.token as string;
}

async function createActiveRaffle(token: string, totalTickets = 10) {
  const response = await request(app)
    .post("/api/raffles")
    .set("Authorization", `Bearer ${token}`)
    .send({
      title: "Test raffle",
      itemType: "car",
      itemDetails: { specs: "Test car" },
      ticketPrice: 100,
      totalTickets,
      salesEndAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    })
    .expect(201);
  await request(app)
    .patch(`/api/raffles/${response.body.id}/activate`)
    .set("Authorization", `Bearer ${token}`)
    .expect(200);
  return response.body.id as string;
}

describe("Raffle platform API", () => {
  beforeEach(async () => {
    sentOtp = null;
    await seedAdmin();
    jest.spyOn(smsService, "send").mockImplementation(async (_phone, message) => {
      sentOtp = message.match(/\b\d{6}\b/)?.[0] ?? null;
    });
    jest.spyOn(randomService, "fetch").mockResolvedValue({
      value: 3n,
      source: "drand:test-chain",
      signature: "test-signature",
      round: 1,
      randomness: "0000000000000000000000000000000000000000000000000000000000000003",
      previousSignature: "test-previous-signature",
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("supports payment proof submission, admin approval, ticket issue, and public draw proof", async () => {
    const admin = await adminToken();
    const raffleId = await createActiveRaffle(admin, 10);
    const buyer = await buyerToken();

    const order = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${buyer}`)
      .send({ raffleId, quantity: 2 })
      .expect(200);
    expect(order.body.status).toBe("pending");
    expect(order.body.amount).toBe("200");

    const payment = await request(app)
      .post("/api/payments/submit-proof")
      .set("Authorization", `Bearer ${buyer}`)
      .field("orderId", order.body.id)
      .field("paymentMethod", "telebirr")
      .field("reference", "receipt-1")
      .attach("proof", PNG_SCREENSHOT, { filename: "receipt.png", contentType: "image/png" })
      .expect(202);
    expect(payment.body).toMatchObject({ success: true, status: "review" });

    await request(app)
      .post(`/api/draws/${raffleId}/prepare`)
      .set("Authorization", `Bearer ${admin}`)
      .expect(409);

    const privateProof = await request(app)
      .get(`/api/orders/${order.body.id}/proof`)
      .set("Authorization", `Bearer ${admin}`)
      .expect(200);
    expect(privateProof.headers["content-type"]).toMatch(/^image\/png/);

    await request(app)
      .get(`/api/orders/${order.body.id}/proof`)
      .set("Authorization", `Bearer ${buyer}`)
      .expect(403);

    const approval = await request(app)
      .patch(`/api/orders/${order.body.id}/approve`)
      .set("Authorization", `Bearer ${admin}`)
      .expect(200);
    expect(approval.body.tickets).toHaveLength(2);

    const prepared = await request(app)
      .post(`/api/draws/${raffleId}/prepare`)
      .set("Authorization", `Bearer ${admin}`)
      .expect(200);
    expect(prepared.body.ticketListHash).toMatch(/^[a-f0-9]{64}$/);

    const executed = await request(app)
      .post(`/api/draws/${raffleId}/execute`)
      .set("Authorization", `Bearer ${admin}`)
      .expect(200);
    expect(executed.body.winner.ticketNumber).toMatch(/^R[A-F0-9]{6}-\d{6}$/);

    const proof = await request(app).get(`/api/draws/${raffleId}/public-proof`).expect(200);
    expect(proof.body.ticketListHash).toBe(prepared.body.ticketListHash);
    expect(proof.body.ticketNumbers).toHaveLength(2);
    expect(proof.body.proof).toMatchObject({
      signature: "test-signature",
      round: 1,
      randomness: "0000000000000000000000000000000000000000000000000000000000000003",
      previousSignature: "test-previous-signature",
    });
    expect(proof.body.ticketNumbers[Number(BigInt(proof.body.randomSeed) % 2n)])
      .toBe(executed.body.winner.ticketNumber);
  });

  it("reserves capacity for pending orders and rejects excess purchases", async () => {
    const admin = await adminToken();
    const raffleId = await createActiveRaffle(admin, 2);
    const buyer = await buyerToken();
    await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${buyer}`)
      .send({ raffleId, quantity: 2 })
      .expect(200);
    await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${buyer}`)
      .send({ raffleId, quantity: 1 })
      .expect(400);
  });

  it("requires authentication before accepting payment proof", async () => {
    const admin = await adminToken();
    const raffleId = await createActiveRaffle(admin);
    const buyer = await buyerToken();
    const order = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${buyer}`)
      .send({ raffleId, quantity: 1 })
      .expect(200);

    await request(app)
      .post("/api/payments/submit-proof")
      .field("orderId", order.body.id)
      .field("paymentMethod", "telebirr")
      .attach("proof", PNG_SCREENSHOT, { filename: "receipt.png", contentType: "image/png" })
      .expect(401);
  });

  it("rejects orders for a raffle after the draw is prepared", async () => {
    const admin = await adminToken();
    const raffleId = await createActiveRaffle(admin);
    const buyer = await buyerToken();
    const order = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${buyer}`)
      .send({ raffleId, quantity: 1 })
      .expect(200);
    await request(app)
      .post("/api/payments/submit-proof")
      .set("Authorization", `Bearer ${buyer}`)
      .field("orderId", order.body.id)
      .field("paymentMethod", "telebirr")
      .attach("proof", PNG_SCREENSHOT, { filename: "receipt.png", contentType: "image/png" })
      .expect(202);

    await request(app)
      .post(`/api/draws/${raffleId}/prepare`)
      .set("Authorization", `Bearer ${admin}`)
      .expect(409);

    await request(app)
      .patch(`/api/orders/${order.body.id}/approve`)
      .set("Authorization", `Bearer ${admin}`)
      .expect(200);
    await request(app)
      .post(`/api/draws/${raffleId}/prepare`)
      .set("Authorization", `Bearer ${admin}`)
      .expect(200);
    await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${buyer}`)
      .send({ raffleId, quantity: 1 })
      .expect(400);
  });
});
