"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authRouter = void 0;
const express_1 = require("express");
const auth_controller_1 = require("../controllers/auth.controller");
const auth_middleware_1 = require("../middleware/auth.middleware");
const auth_rate_limit_middleware_1 = require("../middleware/auth-rate-limit.middleware");
exports.authRouter = (0, express_1.Router)();
exports.authRouter.get("/admin/setup-status", auth_controller_1.authController.adminSetupStatus);
exports.authRouter.post("/admin/setup", (req, res, next) => {
    if (!(0, auth_controller_1.isLocalDevelopmentRequest)(req)) {
        res.status(404).json({ error: "Not found" });
        return;
    }
    next();
}, auth_rate_limit_middleware_1.adminSetupLimiter, auth_controller_1.authController.createFirstAdmin);
exports.authRouter.post("/register", auth_rate_limit_middleware_1.customerAuthLimiter, auth_controller_1.authController.registerCustomer);
exports.authRouter.post("/login", auth_rate_limit_middleware_1.customerAuthLimiter, auth_controller_1.authController.customerLogin);
exports.authRouter.post("/request-otp", auth_rate_limit_middleware_1.otpRequestLimiter, auth_controller_1.authController.requestOtp);
exports.authRouter.post("/verify-otp", auth_rate_limit_middleware_1.otpVerifyLimiter, auth_controller_1.authController.verifyOtp);
exports.authRouter.post("/admin/login", auth_rate_limit_middleware_1.adminLoginLimiter, auth_controller_1.authController.adminLogin);
exports.authRouter.get("/me", auth_middleware_1.authRequired, auth_controller_1.authController.me);
