"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.hashOtp = hashOtp;
exports.verifyOtp = verifyOtp;
const crypto_1 = __importDefault(require("crypto"));
const env_1 = require("../config/env");
const OTP_HASH_PREFIX = "hmac-sha256:";
function hashOtp(code) {
    const digest = crypto_1.default.createHmac("sha256", env_1.env.JWT_SECRET).update(code).digest("hex");
    return `${OTP_HASH_PREFIX}${digest}`;
}
function verifyOtp(code, storedValue) {
    if (!storedValue.startsWith(OTP_HASH_PREFIX))
        return false;
    const storedDigest = storedValue.slice(OTP_HASH_PREFIX.length);
    if (!/^[a-f0-9]{64}$/i.test(storedDigest))
        return false;
    const expected = Buffer.from(storedDigest, "hex");
    const actual = Buffer.from(hashOtp(code).slice(OTP_HASH_PREFIX.length), "hex");
    return crypto_1.default.timingSafeEqual(actual, expected);
}
