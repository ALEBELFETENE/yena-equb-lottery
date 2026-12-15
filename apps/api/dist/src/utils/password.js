"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.hashPassword = hashPassword;
exports.verifyPassword = verifyPassword;
const crypto_1 = __importDefault(require("crypto"));
const KEY_LENGTH = 64;
function hashPassword(password) {
    const salt = crypto_1.default.randomBytes(16).toString("hex");
    const hash = crypto_1.default.scryptSync(password, salt, KEY_LENGTH).toString("hex");
    return `scrypt$${salt}$${hash}`;
}
function verifyPassword(password, storedHash) {
    const [algorithm, salt, encodedHash] = storedHash.split("$");
    if (algorithm !== "scrypt" || !salt || !encodedHash || !/^[a-f0-9]{128}$/i.test(encodedHash)) {
        return false;
    }
    const expected = Buffer.from(encodedHash, "hex");
    const actual = crypto_1.default.scryptSync(password, salt, KEY_LENGTH);
    return crypto_1.default.timingSafeEqual(actual, expected);
}
