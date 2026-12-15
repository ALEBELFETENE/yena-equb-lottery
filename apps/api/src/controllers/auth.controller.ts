import { Request, Response } from "express";
import { prisma } from "../config/db";
import { env } from "../config/env";
import { authService } from "../services/auth.service";
import { asyncHandler } from "../utils/asyncHandler";
import { HttpError } from "../utils/httpError";

export const authController = {
  registerCustomer: asyncHandler(async (req: Request, res: Response) => {
    const { fullName, phone, password } = req.body ?? {};
    if (
      typeof fullName !== "string" ||
      typeof phone !== "string" ||
      typeof password !== "string"
    ) {
      throw new HttpError(400, "Name, phone, and password are required");
    }
    res.status(201).json(await authService.registerCustomer(fullName, phone, password));
  }),

  customerLogin: asyncHandler(async (req: Request, res: Response) => {
    const { phone, password } = req.body ?? {};
    if (typeof phone !== "string" || typeof password !== "string") {
      throw new HttpError(400, "Phone and password are required");
    }
    res.json(await authService.customerLogin(phone, password));
  }),

  adminSetupStatus: asyncHandler(async (req: Request, res: Response) => {
    if (!isLocalDevelopmentRequest(req)) {
      res.json({ available: false });
      return;
    }
    res.json({ available: await authService.adminSetupAvailable() });
  }),

  createFirstAdmin: asyncHandler(async (req: Request, res: Response) => {
    const { phone, password, confirmPassword } = req.body ?? {};
    if (
      typeof phone !== "string" ||
      typeof password !== "string" ||
      typeof confirmPassword !== "string"
    ) {
      throw new HttpError(400, "Phone, password, and password confirmation are required");
    }
    if (password !== confirmPassword) throw new HttpError(400, "Passwords do not match");
    res.status(201).json(await authService.createFirstAdmin(phone, password));
  }),

  requestOtp: asyncHandler(async (req: Request, res: Response) => {
    const { phone } = req.body;
    if (typeof phone !== "string") throw new HttpError(400, "phone is required");
    res.json(await authService.requestOtp(phone));
  }),

  verifyOtp: asyncHandler(async (req: Request, res: Response) => {
    const { phone, code } = req.body;
    if (typeof phone !== "string" || typeof code !== "string") {
      throw new HttpError(400, "phone and code are required");
    }
    res.json(await authService.verifyOtp(phone, code));
  }),

  adminLogin: asyncHandler(async (req: Request, res: Response) => {
    const { phone, password } = req.body;
    if (typeof phone !== "string" || typeof password !== "string") {
      throw new HttpError(400, "phone and password are required");
    }
    res.json(await authService.adminLogin(phone, password));
  }),

  me: asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).user.id as string;
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, phone: true, fullName: true, role: true, isVerified: true },
    });
    if (!user) throw new HttpError(404, "User not found");
    res.json({ user });
  }),
};

export function isLocalDevelopmentRequest(req: Request): boolean {
  const runtimeMode = process.env.NODE_ENV;
  if (
    env.NODE_ENV === "production" ||
    (runtimeMode !== "development" && runtimeMode !== "test")
  ) {
    return false;
  }
  const address = req.socket.remoteAddress?.replace(/^::ffff:/, "");
  return address === "127.0.0.1" || address === "::1";
}
