import { Router } from "express";
import { authController, isLocalDevelopmentRequest } from "../controllers/auth.controller";
import { authRequired } from "../middleware/auth.middleware";
import {
  adminSetupLimiter,
  adminLoginLimiter,
  customerAuthLimiter,
  otpRequestLimiter,
  otpVerifyLimiter,
} from "../middleware/auth-rate-limit.middleware";

export const authRouter = Router();
authRouter.get("/admin/setup-status", authController.adminSetupStatus);
authRouter.post(
  "/admin/setup",
  (req, res, next) => {
    if (!isLocalDevelopmentRequest(req)) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    next();
  },
  adminSetupLimiter,
  authController.createFirstAdmin
);
authRouter.post("/register", customerAuthLimiter, authController.registerCustomer);
authRouter.post("/login", customerAuthLimiter, authController.customerLogin);
authRouter.post("/request-otp", otpRequestLimiter, authController.requestOtp);
authRouter.post("/verify-otp", otpVerifyLimiter, authController.verifyOtp);
authRouter.post("/admin/login", adminLoginLimiter, authController.adminLogin);
authRouter.get("/me", authRequired, authController.me);