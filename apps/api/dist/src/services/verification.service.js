"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.verificationService = void 0;
const axios_1 = __importDefault(require("axios"));
const env_1 = require("../config/env");
const logger_1 = require("../config/logger");
const httpError_1 = require("../utils/httpError");
exports.verificationService = {
    /**
     * Extracts a Telebirr reference from raw text (from OCR or user input).
     * Telebirr refs look like: FT + 8-10 alphanumerics, or CE + digits.
     */
    extractReference(rawText) {
        const match = rawText.match(/\b(FT[A-Z0-9]{8,12}|CE[0-9]{6,12})\b/i);
        return match ? match[1].toUpperCase() : null;
    },
    /**
     * Verifies a Telebirr reference against the official receipt endpoint.
     * Note: endpoint is geo-restricted — run this server from Ethiopia.
     */
    async verifyTelebirr(input) {
        const ref = this.extractReference(input.reference);
        if (!ref)
            throw new httpError_1.HttpError(400, "Invalid Telebirr transaction reference");
        if (!Number.isFinite(input.expectedAmount) || input.expectedAmount <= 0) {
            throw new httpError_1.HttpError(400, "Expected payment amount must be positive");
        }
        try {
            const baseUrl = env_1.env.TELEBIRR_VERIFY_URL.endsWith("/")
                ? env_1.env.TELEBIRR_VERIFY_URL
                : `${env_1.env.TELEBIRR_VERIFY_URL}/`;
            const res = await axios_1.default.get(new URL(encodeURIComponent(ref), baseUrl).toString(), {
                timeout: 15_000,
                headers: { "User-Agent": "Mozilla/5.0 RaffleSystem/1.0" },
            });
            if (typeof res.data !== "string") {
                throw new httpError_1.HttpError(502, "Payment receipt response could not be validated");
            }
            const html = res.data;
            const referencePattern = new RegExp(`\\b${ref}\\b`, "i");
            if (!referencePattern.test(html)) {
                throw new httpError_1.HttpError(502, "Payment receipt did not confirm the transaction reference");
            }
            const amountMatch = html.match(/(?:Amount|የክፍያ መጠን)[^\d]*([\d,]+(?:\.\d{1,2})?)/i);
            if (!amountMatch) {
                throw new httpError_1.HttpError(502, "Payment receipt amount could not be validated");
            }
            const paidAmount = Number(amountMatch[1].replace(/,/g, ""));
            if (!Number.isFinite(paidAmount)) {
                throw new httpError_1.HttpError(502, "Payment receipt amount could not be validated");
            }
            const receiverMatch = html.match(/(?:To|Receiver|ተቀባይ)\s*:?\s*(?:<\/[^>]+>\s*)?<[^>]*>\s*([^<]+)/i);
            const receiverName = receiverMatch ? receiverMatch[1].trim() : "Unknown";
            if (normalizeReceiverName(receiverName) !== normalizeReceiverName(env_1.env.TELEBIRR_RECEIVER_NAME)) {
                return { ok: false, transactionRef: ref, paidAmount, receiverName, reason: "Receiver mismatch" };
            }
            if (Math.round(paidAmount * 100) !== Math.round(input.expectedAmount * 100)) {
                return { ok: false, transactionRef: ref, paidAmount, receiverName, reason: "Amount mismatch" };
            }
            return { ok: true, transactionRef: ref, paidAmount, receiverName };
        }
        catch (err) {
            const message = err instanceof Error ? err.message : "Unknown verification error";
            logger_1.logger.warn({ err: message, ref }, "Telebirr verify failed");
            if (err instanceof httpError_1.HttpError)
                throw err;
            if (axios_1.default.isAxiosError(err) && err.response?.status === 404) {
                throw new httpError_1.HttpError(400, "Transaction reference not found");
            }
            throw new httpError_1.HttpError(502, "Payment verification service unreachable");
        }
    },
};
function normalizeReceiverName(name) {
    return name.trim().replace(/\s+/g, " ").toLowerCase();
}
