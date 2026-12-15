"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.paymentController = void 0;
const crypto_1 = require("crypto");
const promises_1 = require("fs/promises");
const path_1 = require("path");
const db_1 = require("../config/db");
const asyncHandler_1 = require("../utils/asyncHandler");
const httpError_1 = require("../utils/httpError");
const env_1 = require("../config/env");
const logger_1 = require("../config/logger");
const ORDER_HOLD_MS = 15 * 60 * 1000;
const paymentMethods = () => [
    ...(env_1.env.TELEBIRR_RECEIVER_NAME
        ? [{
                id: "telebirr",
                label: "Telebirr",
                recipientName: env_1.env.TELEBIRR_RECEIVER_NAME,
                accountNumber: env_1.env.TELEBIRR_RECEIVER_PHONE || null,
            }]
        : []),
    ...(env_1.env.CBE_ACCOUNT_NAME && env_1.env.CBE_ACCOUNT_NUMBER
        ? [{
                id: "cbe",
                label: "Commercial Bank of Ethiopia",
                recipientName: env_1.env.CBE_ACCOUNT_NAME,
                accountNumber: env_1.env.CBE_ACCOUNT_NUMBER,
            }]
        : []),
    ...(env_1.env.ABYSSINIA_ACCOUNT_NAME && env_1.env.ABYSSINIA_ACCOUNT_NUMBER
        ? [{
                id: "abyssinia",
                label: "Abyssinia Bank",
                recipientName: env_1.env.ABYSSINIA_ACCOUNT_NAME,
                accountNumber: env_1.env.ABYSSINIA_ACCOUNT_NUMBER,
            }]
        : []),
];
function identifyImage(buffer, mimeType) {
    if (mimeType === "image/jpeg" &&
        buffer.length >= 3 &&
        buffer[0] === 0xff &&
        buffer[1] === 0xd8 &&
        buffer[2] === 0xff)
        return { extension: ".jpg" };
    if (mimeType === "image/png" &&
        buffer.length >= 8 &&
        buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
        return { extension: ".png" };
    if (mimeType === "image/webp" &&
        buffer.length >= 12 &&
        buffer.toString("ascii", 0, 4) === "RIFF" &&
        buffer.toString("ascii", 8, 12) === "WEBP")
        return { extension: ".webp" };
    return null;
}
exports.paymentController = {
    instructions: (_req, res) => {
        res.json({ methods: paymentMethods() });
    },
    submitProof: (0, asyncHandler_1.asyncHandler)(async (req, res) => {
        const { orderId, paymentMethod, reference } = req.body;
        if (typeof orderId !== "string" || !orderId) {
            throw new httpError_1.HttpError(400, "orderId is required");
        }
        if (typeof paymentMethod !== "string" || !paymentMethods().some((method) => method.id === paymentMethod)) {
            throw new httpError_1.HttpError(400, "Select a configured payment method");
        }
        if (!req.file)
            throw new httpError_1.HttpError(400, "Payment screenshot is required");
        if (reference !== undefined && (typeof reference !== "string" || reference.trim().length > 128)) {
            throw new httpError_1.HttpError(400, "Transaction reference must be 128 characters or fewer");
        }
        const image = identifyImage(req.file.buffer, req.file.mimetype);
        if (!image)
            throw new httpError_1.HttpError(400, "The uploaded file is not a valid JPEG, PNG, or WebP image");
        const order = await db_1.prisma.order.findUnique({ where: { id: orderId } });
        if (!order)
            throw new httpError_1.HttpError(404, "Order not found");
        if (order.userId !== req.user.id)
            throw new httpError_1.HttpError(403, "Order belongs to another user");
        if (order.status !== "pending")
            throw new httpError_1.HttpError(400, "Order is not awaiting payment proof");
        if (order.createdAt.getTime() < Date.now() - ORDER_HOLD_MS) {
            const expired = await db_1.prisma.order.updateMany({
                where: {
                    id: order.id,
                    status: "pending",
                    createdAt: { lt: new Date(Date.now() - ORDER_HOLD_MS) },
                },
                data: { status: "expired" },
            });
            if (expired.count !== 1)
                throw new httpError_1.HttpError(409, "Order is no longer payable");
            throw new httpError_1.HttpError(400, "Order expired");
        }
        const filename = `${(0, crypto_1.randomUUID)()}${image.extension}`;
        const uploadDirectory = (0, path_1.resolve)(env_1.env.UPLOAD_DIR);
        const filePath = (0, path_1.resolve)(uploadDirectory, filename);
        await (0, promises_1.mkdir)(uploadDirectory, { recursive: true });
        await (0, promises_1.writeFile)(filePath, req.file.buffer, { flag: "wx" });
        let updated;
        try {
            updated = await db_1.prisma.order.updateMany({
                where: {
                    id: order.id,
                    userId: order.userId,
                    status: "pending",
                    createdAt: { gte: new Date(Date.now() - ORDER_HOLD_MS) },
                },
                data: {
                    status: "review",
                    paymentMethod,
                    submittedReference: typeof reference === "string" && reference.trim()
                        ? reference.trim()
                        : null,
                    proofUrl: filename,
                },
            });
        }
        catch (error) {
            await (0, promises_1.unlink)(filePath).catch((cleanupError) => {
                logger_1.logger.error({ err: cleanupError, filePath }, "Failed to clean up an unlinked payment proof");
            });
            throw error;
        }
        if (updated.count !== 1) {
            await (0, promises_1.unlink)(filePath).catch((cleanupError) => {
                logger_1.logger.error({ err: cleanupError, filePath }, "Failed to clean up an unlinked payment proof");
            });
            throw new httpError_1.HttpError(409, "Order is no longer payable");
        }
        res.status(202).json({ success: true, status: "review" });
    }),
};
