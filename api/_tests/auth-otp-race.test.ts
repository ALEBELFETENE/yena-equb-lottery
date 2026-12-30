import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { prisma } from "../_src/config/db";
import { authService } from "../_src/services/auth.service";
import { hashOtp } from "../_src/utils/otp";

const PHONE = "+251911000002";

describe("OTP verification concurrency", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("increments failed attempts only while the same OTP is current and under the limit", async () => {
    const expiresAt = new Date(Date.now() + 60_000);
    jest.spyOn(prisma.otp, "findUnique").mockResolvedValue({
      phone: PHONE,
      code: hashOtp("123456"),
      attempts: 2,
      expiresAt,
      createdAt: new Date(),
    } as never);
    const updateMany = jest.spyOn(prisma.otp, "updateMany").mockResolvedValue({ count: 1 });

    await expect(authService.verifyOtp(PHONE, "000000"))
      .rejects.toMatchObject({ status: 400, message: "Incorrect OTP" });

    expect(updateMany).toHaveBeenCalledWith({
      where: {
        phone: PHONE,
        code: hashOtp("123456"),
        attempts: { lt: 5 },
        expiresAt: { gt: expect.any(Date) },
      },
      data: { attempts: { increment: 1 } },
    });
  });

  it("returns too many attempts when a concurrent failure reaches the limit", async () => {
    const expiresAt = new Date(Date.now() + 60_000);
    jest.spyOn(prisma.otp, "findUnique")
      .mockResolvedValueOnce({
        phone: PHONE,
        code: hashOtp("123456"),
        attempts: 4,
        expiresAt,
        createdAt: new Date(),
      } as never)
      .mockResolvedValueOnce({
        phone: PHONE,
        code: hashOtp("123456"),
        attempts: 5,
        expiresAt,
        createdAt: new Date(),
      } as never);
    jest.spyOn(prisma.otp, "updateMany").mockResolvedValue({ count: 0 });

    await expect(authService.verifyOtp(PHONE, "000000"))
      .rejects.toMatchObject({ status: 429, message: "Too many attempts" });
  });

  it("consumes a valid OTP conditionally and creates the user once", async () => {
    const expiresAt = new Date(Date.now() + 60_000);
    jest.spyOn(prisma.otp, "findUnique").mockResolvedValue({
      phone: PHONE,
      code: hashOtp("123456"),
      attempts: 0,
      expiresAt,
      createdAt: new Date(),
    } as never);
    const deleteMany = jest.spyOn(prisma.otp, "deleteMany").mockResolvedValue({ count: 1 });
    const upsert = jest.spyOn(prisma.user, "upsert").mockResolvedValue({
      id: "buyer-id",
      phone: PHONE,
      role: "buyer",
    } as never);

    const result = await authService.verifyOtp(PHONE, "123456");

    expect(result.user).toEqual({ id: "buyer-id", phone: PHONE, role: "buyer" });
    expect(result.token).toEqual(expect.any(String));
    expect(deleteMany).toHaveBeenCalledWith({
      where: {
        phone: PHONE,
        code: hashOtp("123456"),
        attempts: { lt: 5 },
        expiresAt: { gt: expect.any(Date) },
      },
    });
    expect(upsert).toHaveBeenCalledTimes(1);
  });

  it("does not create a user if another request has already consumed the OTP", async () => {
    const expiresAt = new Date(Date.now() + 60_000);
    jest.spyOn(prisma.otp, "findUnique")
      .mockResolvedValueOnce({
        phone: PHONE,
        code: hashOtp("123456"),
        attempts: 0,
        expiresAt,
        createdAt: new Date(),
      } as never)
      .mockResolvedValueOnce(null);
    jest.spyOn(prisma.otp, "deleteMany").mockResolvedValue({ count: 0 });
    const upsert = jest.spyOn(prisma.user, "upsert");

    await expect(authService.verifyOtp(PHONE, "123456"))
      .rejects.toMatchObject({ status: 400, message: "OTP not requested" });
    expect(upsert).not.toHaveBeenCalled();
  });
});
