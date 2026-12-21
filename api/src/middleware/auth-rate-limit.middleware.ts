import { rateLimit } from "express-rate-limit";
import { env } from "../config/env";

function authLimiter(limit: number, message: string) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    skip: () => env.NODE_ENV === "development",
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({ error: message });
    },
  });
}

export const otpRequestLimiter = authLimiter(5, "Too many OTP requests. Try again later.");
export const otpVerifyLimiter = authLimiter(10, "Too many OTP attempts. Try again later.");
export const adminLoginLimiter = authLimiter(10, "Too many login attempts. Try again later.");
export const customerAuthLimiter = authLimiter(10, "Too many sign-in attempts. Try again later.");
export const adminSetupLimiter = authLimiter(5, "Too many setup attempts. Try again later.");
