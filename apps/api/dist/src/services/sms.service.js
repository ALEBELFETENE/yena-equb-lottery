"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.smsService = void 0;
const axios_1 = __importDefault(require("axios"));
const logger_1 = require("../config/logger");
const httpError_1 = require("../utils/httpError");
exports.smsService = {
    async send(phone, message) {
        // 🔧 DEV STUB — prints to console. Replace with AfroMessage below in prod.
        if (process.env.NODE_ENV !== "production") {
            console.log(`📱 SMS → ${phone}: ${message}`);
            return;
        }
        const apiKey = process.env.AFRO_SMS_API_KEY;
        const senderId = process.env.AFRO_SMS_FROM;
        const senderName = process.env.AFRO_SMS_SENDER;
        const hasPlaceholder = [apiKey, senderId, senderName]
            .some((value) => value && /(replace[-_ ]?with|change[-_ ]?me)/i.test(value));
        if (!apiKey || !senderId || !senderName || hasPlaceholder) {
            logger_1.logger.error("SMS credentials are not configured");
            throw new httpError_1.HttpError(503, "OTP delivery is not configured");
        }
        try {
            const response = await axios_1.default.post("https://api.afromessage.com/api/send", { from: senderId, sender: senderName, to: phone, message }, { headers: { Authorization: `Bearer ${apiKey}` } });
            if (response.data?.acknowledge !== "success") {
                logger_1.logger.error({ acknowledge: response.data?.acknowledge ?? "missing" }, "SMS provider rejected the message");
                throw new httpError_1.HttpError(502, "OTP delivery failed");
            }
        }
        catch (err) {
            if (err instanceof httpError_1.HttpError)
                throw err;
            const message = err instanceof Error ? err.message : "Unknown SMS provider error";
            logger_1.logger.error({ err: message, phone }, "SMS send failed");
            throw new httpError_1.HttpError(502, "OTP delivery failed");
        }
    },
};
