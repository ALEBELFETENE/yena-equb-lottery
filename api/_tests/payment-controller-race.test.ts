import { afterEach, describe, expect, it, jest } from "@jest/globals";
import jwt from "jsonwebtoken";
import request from "supertest";
import { prisma } from "../_src/config/db";
import { env } from "../_src/config/env";
import { createServer } from "../_src/server";

const USER_ID = "buyer-id";
const token = jwt.sign({ sub: USER_ID, role: "buyer" }, env.JWT_SECRET);
const PNG_SCREENSHOT = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

describe("Payment proof submission", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("requires authentication before accepting a screenshot", async () => {
    await request(createServer())
      .post("/api/payments/submit-proof")
      .field("orderId", "order-id")
      .field("paymentMethod", "telebirr")
      .attach("proof", PNG_SCREENSHOT, { filename: "receipt.png", contentType: "image/png" })
      .expect(401);
  });

  it("rejects payment methods that are not configured", async () => {
    const findUnique = jest.spyOn(prisma.order, "findUnique");
    await request(createServer())
      .post("/api/payments/submit-proof")
      .set("Authorization", `Bearer ${token}`)
      .field("orderId", "order-id")
      .field("paymentMethod", "unconfigured")
      .attach("proof", PNG_SCREENSHOT, { filename: "receipt.png", contentType: "image/png" })
      .expect(400)
      .expect({ error: "Select a configured payment method" });

    expect(findUnique).not.toHaveBeenCalled();
  });
});
