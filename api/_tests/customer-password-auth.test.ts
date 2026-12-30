import { afterEach, describe, expect, it, jest } from "@jest/globals";
import request from "supertest";
import { prisma } from "../_src/config/db";
import { createServer } from "../_src/server";
import { authService } from "../_src/services/auth.service";
import { hashPassword, verifyPassword } from "../_src/utils/password";

describe("Customer password authentication", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("registers a buyer with a normalized phone and hashed password", async () => {
    jest.spyOn(prisma.user, "findUnique").mockResolvedValue(null);
    const create = jest.spyOn(prisma.user, "create").mockResolvedValue({
      id: "buyer-id",
      phone: "+251911234567",
      role: "buyer",
      passwordHash: "stored-hash",
    } as never);

    const result = await authService.registerCustomer(
      "  Example Customer  ",
      "0911234567",
      "a-long-customer-password"
    );

    expect(result.user).toEqual({ id: "buyer-id", phone: "+251911234567", role: "buyer" });
    expect(result.token).toEqual(expect.any(String));
    const createArgs = create.mock.calls[0][0];
    expect(createArgs.data).toMatchObject({
      fullName: "Example Customer",
      phone: "+251911234567",
      role: "buyer",
      isVerified: false,
    });
    const passwordHash = createArgs.data.passwordHash;
    expect(passwordHash).toEqual(expect.any(String));
    if (typeof passwordHash !== "string") throw new Error("Expected registration to store a password hash");
    expect(verifyPassword("a-long-customer-password", passwordHash)).toBe(true);
  });

  it("rejects duplicate phone numbers without changing the existing account", async () => {
    jest.spyOn(prisma.user, "findUnique").mockResolvedValue({ id: "existing" } as never);
    const create = jest.spyOn(prisma.user, "create");

    await expect(
      authService.registerCustomer("Customer", "+251911234567", "a-long-customer-password")
    ).rejects.toMatchObject({ status: 409 });
    expect(create).not.toHaveBeenCalled();
  });

  it("logs in a buyer with a valid phone and password", async () => {
    const passwordHash = hashPassword("a-long-customer-password");
    jest.spyOn(prisma.user, "findUnique").mockResolvedValue({
      id: "buyer-id",
      phone: "+251911234567",
      role: "buyer",
      passwordHash,
    } as never);

    const result = await authService.customerLogin("0911234567", "a-long-customer-password");

    expect(result.user).toEqual({ id: "buyer-id", phone: "+251911234567", role: "buyer" });
    expect(result.token).toEqual(expect.any(String));
  });

  it("rejects invalid credentials", async () => {
    jest.spyOn(prisma.user, "findUnique").mockResolvedValue(null);

    await expect(authService.customerLogin("+251911234567", "wrong-password"))
      .rejects.toMatchObject({ status: 401, message: "Invalid phone or password" });
  });

  it("exposes the registration and password-login API routes", async () => {
    const registered = {
      token: "customer-token",
      user: { id: "buyer-id", phone: "+251911234567", role: "buyer" },
    };
    jest.spyOn(authService, "registerCustomer").mockResolvedValue(registered);
    jest.spyOn(authService, "customerLogin").mockResolvedValue(registered);
    const app = createServer();

    await request(app)
      .post("/api/auth/register")
      .send({ fullName: "Example Customer", phone: "+251911234567", password: "a-long-password" })
      .expect(201)
      .expect(registered);
    await request(app)
      .post("/api/auth/login")
      .send({ phone: "+251911234567", password: "a-long-password" })
      .expect(200)
      .expect(registered);
  });
});
