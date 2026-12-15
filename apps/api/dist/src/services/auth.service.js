"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authService = void 0;
const crypto_1 = __importDefault(require("crypto"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const db_1 = require("../config/db");
const env_1 = require("../config/env");
const sms_service_1 = require("./sms.service");
const httpError_1 = require("../utils/httpError");
const otp_1 = require("../utils/otp");
const password_1 = require("../utils/password");
const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_ATTEMPTS = 5;
exports.authService = {
    async registerCustomer(fullName, phone, password) {
        const normalized = normalizePhone(phone);
        if (!normalized)
            throw new httpError_1.HttpError(400, "Invalid phone number");
        const name = fullName.trim();
        if (!name || name.length > 100) {
            throw new httpError_1.HttpError(400, "Name must be between 1 and 100 characters");
        }
        if (password.length < 4) {
            throw new httpError_1.HttpError(400, "Password must be at least 4 characters");
        }
        const existingUser = await db_1.prisma.user.findUnique({
            where: { phone: normalized },
            select: { id: true },
        });
        if (existingUser) {
            throw new httpError_1.HttpError(409, "An account with this phone number already exists. Sign in instead.");
        }
        try {
            const user = await db_1.prisma.user.create({
                data: {
                    fullName: name,
                    phone: normalized,
                    passwordHash: (0, password_1.hashPassword)(password),
                    role: "buyer",
                    isVerified: false,
                },
            });
            return createCustomerSession(user);
        }
        catch (error) {
            if (typeof error === "object" &&
                error !== null &&
                "code" in error &&
                error.code === "P2002") {
                throw new httpError_1.HttpError(409, "An account with this phone number already exists. Sign in instead.");
            }
            throw error;
        }
    },
    async customerLogin(phone, password) {
        const normalized = normalizePhone(phone);
        if (!normalized)
            throw new httpError_1.HttpError(401, "Invalid phone or password");
        const user = await db_1.prisma.user.findUnique({ where: { phone: normalized } });
        if (!user ||
            user.role !== "buyer" ||
            !user.passwordHash ||
            !(0, password_1.verifyPassword)(password, user.passwordHash)) {
            throw new httpError_1.HttpError(401, "Invalid phone or password");
        }
        return createCustomerSession(user);
    },
    async adminSetupAvailable() {
        return (await db_1.prisma.user.count({ where: { role: "admin" } })) === 0;
    },
    async createFirstAdmin(phone, password) {
        const normalized = normalizePhone(phone);
        if (!normalized)
            throw new httpError_1.HttpError(400, "Invalid phone number");
        if (password.length < 12 || /(replace[-_ ]?with|change[-_ ]?me)/i.test(password)) {
            throw new httpError_1.HttpError(400, "Password must be at least 12 characters and not a placeholder");
        }
        return db_1.prisma.$transaction(async (transaction) => {
            await transaction.$queryRaw `SELECT pg_advisory_xact_lock(80304102, 1)::text AS locked`;
            const existingAdmin = await transaction.user.findFirst({
                where: { role: "admin" },
                select: { id: true },
            });
            if (existingAdmin)
                throw new httpError_1.HttpError(409, "The first admin account has already been created");
            const existingUser = await transaction.user.findUnique({
                where: { phone: normalized },
                select: { id: true },
            });
            if (existingUser)
                throw new httpError_1.HttpError(409, "That phone number already belongs to a user");
            const user = await transaction.user.create({
                data: {
                    phone: normalized,
                    role: "admin",
                    isVerified: true,
                    passwordHash: (0, password_1.hashPassword)(password),
                    fullName: "Admin",
                },
            });
            const token = jsonwebtoken_1.default.sign({ sub: user.id, phone: user.phone, role: "admin" }, env_1.env.JWT_SECRET, { expiresIn: env_1.env.JWT_EXPIRES_IN });
            return { token, user: { id: user.id, phone: user.phone, role: "admin" } };
        });
    },
    /** Step 1: user enters phone → we generate + send OTP */
    async requestOtp(phone) {
        // Basic Ethiopian phone validation: +2519XXXXXXXX or 09XXXXXXXX
        const normalized = normalizePhone(phone);
        if (!normalized)
            throw new httpError_1.HttpError(400, "Invalid phone number");
        const code = String(crypto_1.default.randomInt(100000, 1_000_000));
        const expiresAt = new Date(Date.now() + OTP_TTL_MS);
        // Store OTP in DB (simple, no Redis needed for MVP)
        await db_1.prisma.otp.upsert({
            where: { phone: normalized },
            create: { phone: normalized, code: (0, otp_1.hashOtp)(code), expiresAt, attempts: 0 },
            update: { code: (0, otp_1.hashOtp)(code), expiresAt, attempts: 0 },
        });
        await sms_service_1.smsService.send(normalized, `Your ዕጣ OTP: ${code}. Expires in 5 min.`);
        return { sent: true, phone: normalized };
    },
    /** Step 2: user enters OTP → we verify + return JWT */
    async verifyOtp(phone, code) {
        const normalized = normalizePhone(phone);
        if (!normalized)
            throw new httpError_1.HttpError(400, "Invalid phone number");
        const record = await db_1.prisma.otp.findUnique({ where: { phone: normalized } });
        if (!record)
            throw new httpError_1.HttpError(400, "OTP not requested");
        const now = new Date();
        if (record.expiresAt <= now)
            throw new httpError_1.HttpError(400, "OTP expired");
        if (record.attempts >= MAX_ATTEMPTS)
            throw new httpError_1.HttpError(429, "Too many attempts");
        if (!(0, otp_1.verifyOtp)(code, record.code)) {
            const incremented = await db_1.prisma.otp.updateMany({
                where: {
                    phone: normalized,
                    code: record.code,
                    attempts: { lt: MAX_ATTEMPTS },
                    expiresAt: { gt: now },
                },
                data: { attempts: { increment: 1 } },
            });
            if (incremented.count === 0) {
                const current = await db_1.prisma.otp.findUnique({ where: { phone: normalized } });
                if (!current)
                    throw new httpError_1.HttpError(400, "OTP not requested");
                if (current.expiresAt <= new Date())
                    throw new httpError_1.HttpError(400, "OTP expired");
                if (current.attempts >= MAX_ATTEMPTS)
                    throw new httpError_1.HttpError(429, "Too many attempts");
            }
            throw new httpError_1.HttpError(400, "Incorrect OTP");
        }
        const consumed = await db_1.prisma.otp.deleteMany({
            where: {
                phone: normalized,
                code: record.code,
                attempts: { lt: MAX_ATTEMPTS },
                expiresAt: { gt: now },
            },
        });
        if (consumed.count === 0) {
            const current = await db_1.prisma.otp.findUnique({ where: { phone: normalized } });
            if (!current)
                throw new httpError_1.HttpError(400, "OTP not requested");
            if (current.expiresAt <= new Date())
                throw new httpError_1.HttpError(400, "OTP expired");
            if (current.attempts >= MAX_ATTEMPTS)
                throw new httpError_1.HttpError(429, "Too many attempts");
            throw new httpError_1.HttpError(400, "OTP is no longer valid");
        }
        const user = await db_1.prisma.user.upsert({
            where: { phone: normalized },
            create: { phone: normalized, isVerified: true, role: "buyer" },
            update: { isVerified: true },
        });
        const token = jsonwebtoken_1.default.sign({ sub: user.id, phone: user.phone, role: user.role }, env_1.env.JWT_SECRET, { expiresIn: env_1.env.JWT_EXPIRES_IN });
        return { token, user: { id: user.id, phone: user.phone, role: user.role } };
    },
    /** Admin password login (email + password) */
    async adminLogin(phone, password) {
        const normalized = normalizePhone(phone);
        if (!normalized)
            throw new httpError_1.HttpError(401, "Invalid credentials");
        const user = await db_1.prisma.user.findUnique({ where: { phone: normalized } });
        if (!user || user.role !== "admin")
            throw new httpError_1.HttpError(401, "Invalid credentials");
        if (!user.passwordHash || !(0, password_1.verifyPassword)(password, user.passwordHash)) {
            throw new httpError_1.HttpError(401, "Invalid credentials");
        }
        const token = jsonwebtoken_1.default.sign({ sub: user.id, phone: user.phone, role: "admin" }, env_1.env.JWT_SECRET, { expiresIn: env_1.env.JWT_EXPIRES_IN });
        return { token, user: { id: user.id, phone: user.phone, role: "admin" } };
    },
};
function normalizePhone(raw) {
    const digits = raw.replace(/\D/g, "");
    if (digits.startsWith("251") && digits.length === 12)
        return "+" + digits;
    if (digits.startsWith("0") && digits.length === 10)
        return "+251" + digits.slice(1);
    if (digits.length === 9)
        return "+251" + digits;
    return null;
}
function createCustomerSession(user) {
    const token = jsonwebtoken_1.default.sign({ sub: user.id, phone: user.phone, role: user.role }, env_1.env.JWT_SECRET, { expiresIn: env_1.env.JWT_EXPIRES_IN });
    return { token, user: { id: user.id, phone: user.phone, role: user.role } };
}
