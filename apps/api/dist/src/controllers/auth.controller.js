"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authController = void 0;
exports.isLocalDevelopmentRequest = isLocalDevelopmentRequest;
const db_1 = require("../config/db");
const env_1 = require("../config/env");
const auth_service_1 = require("../services/auth.service");
const asyncHandler_1 = require("../utils/asyncHandler");
const httpError_1 = require("../utils/httpError");
exports.authController = {
    registerCustomer: (0, asyncHandler_1.asyncHandler)(async (req, res) => {
        const { fullName, phone, password } = req.body ?? {};
        if (typeof fullName !== "string" ||
            typeof phone !== "string" ||
            typeof password !== "string") {
            throw new httpError_1.HttpError(400, "Name, phone, and password are required");
        }
        res.status(201).json(await auth_service_1.authService.registerCustomer(fullName, phone, password));
    }),
    customerLogin: (0, asyncHandler_1.asyncHandler)(async (req, res) => {
        const { phone, password } = req.body ?? {};
        if (typeof phone !== "string" || typeof password !== "string") {
            throw new httpError_1.HttpError(400, "Phone and password are required");
        }
        res.json(await auth_service_1.authService.customerLogin(phone, password));
    }),
    adminSetupStatus: (0, asyncHandler_1.asyncHandler)(async (req, res) => {
        if (!isLocalDevelopmentRequest(req)) {
            res.json({ available: false });
            return;
        }
        res.json({ available: await auth_service_1.authService.adminSetupAvailable() });
    }),
    createFirstAdmin: (0, asyncHandler_1.asyncHandler)(async (req, res) => {
        const { phone, password, confirmPassword } = req.body ?? {};
        if (typeof phone !== "string" ||
            typeof password !== "string" ||
            typeof confirmPassword !== "string") {
            throw new httpError_1.HttpError(400, "Phone, password, and password confirmation are required");
        }
        if (password !== confirmPassword)
            throw new httpError_1.HttpError(400, "Passwords do not match");
        res.status(201).json(await auth_service_1.authService.createFirstAdmin(phone, password));
    }),
    requestOtp: (0, asyncHandler_1.asyncHandler)(async (req, res) => {
        const { phone } = req.body;
        if (typeof phone !== "string")
            throw new httpError_1.HttpError(400, "phone is required");
        res.json(await auth_service_1.authService.requestOtp(phone));
    }),
    verifyOtp: (0, asyncHandler_1.asyncHandler)(async (req, res) => {
        const { phone, code } = req.body;
        if (typeof phone !== "string" || typeof code !== "string") {
            throw new httpError_1.HttpError(400, "phone and code are required");
        }
        res.json(await auth_service_1.authService.verifyOtp(phone, code));
    }),
    adminLogin: (0, asyncHandler_1.asyncHandler)(async (req, res) => {
        const { phone, password } = req.body;
        if (typeof phone !== "string" || typeof password !== "string") {
            throw new httpError_1.HttpError(400, "phone and password are required");
        }
        res.json(await auth_service_1.authService.adminLogin(phone, password));
    }),
    me: (0, asyncHandler_1.asyncHandler)(async (req, res) => {
        const userId = req.user.id;
        const user = await db_1.prisma.user.findUnique({
            where: { id: userId },
            select: { id: true, phone: true, fullName: true, role: true, isVerified: true },
        });
        if (!user)
            throw new httpError_1.HttpError(404, "User not found");
        res.json({ user });
    }),
};
function isLocalDevelopmentRequest(req) {
    const runtimeMode = process.env.NODE_ENV;
    if (env_1.env.NODE_ENV === "production" ||
        (runtimeMode !== "development" && runtimeMode !== "test")) {
        return false;
    }
    const address = req.socket.remoteAddress?.replace(/^::ffff:/, "");
    return address === "127.0.0.1" || address === "::1";
}
