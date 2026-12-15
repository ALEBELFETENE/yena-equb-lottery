"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminSetupLimiter = exports.customerAuthLimiter = exports.adminLoginLimiter = exports.otpVerifyLimiter = exports.otpRequestLimiter = void 0;
const express_rate_limit_1 = require("express-rate-limit");
const env_1 = require("../config/env");
function authLimiter(limit, message) {
    return (0, express_rate_limit_1.rateLimit)({
        windowMs: 15 * 60 * 1000,
        limit,
        skip: () => env_1.env.NODE_ENV === "development",
        standardHeaders: "draft-8",
        legacyHeaders: false,
        handler: (_req, res) => {
            res.status(429).json({ error: message });
        },
    });
}
exports.otpRequestLimiter = authLimiter(5, "Too many OTP requests. Try again later.");
exports.otpVerifyLimiter = authLimiter(10, "Too many OTP attempts. Try again later.");
exports.adminLoginLimiter = authLimiter(10, "Too many login attempts. Try again later.");
exports.customerAuthLimiter = authLimiter(10, "Too many sign-in attempts. Try again later.");
exports.adminSetupLimiter = authLimiter(5, "Too many setup attempts. Try again later.");
