"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.env = void 0;
const zod_1 = require("zod");
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const jwtExpiresIn = zod_1.z
    .string()
    .regex(/^\d+(ms|s|m|h|d|w|y)$/, "JWT_EXPIRES_IN must be a duration such as 15m or 7d")
    .default("7d")
    .transform((value) => value);
const schema = zod_1.z.object({
    NODE_ENV: zod_1.z.enum(["development", "production", "test"]).default("development"),
    PORT: zod_1.z.coerce.number().default(4000),
    DATABASE_URL: zod_1.z.string(),
    JWT_SECRET: zod_1.z
        .string()
        .min(32, "JWT_SECRET must be at least 32 characters")
        .refine((secret) => !/(replace[-_ ]?with|change[-_ ]?me)/i.test(secret), "JWT_SECRET must not be an example placeholder"),
    JWT_EXPIRES_IN: jwtExpiresIn,
    TELEBIRR_VERIFY_URL: zod_1.z.string().url(),
    TELEBIRR_RECEIVER_NAME: zod_1.z.string().trim().default(""),
    TELEBIRR_RECEIVER_PHONE: zod_1.z.string().trim().default(""),
    CBE_ACCOUNT_NAME: zod_1.z.string().trim().default(""),
    CBE_ACCOUNT_NUMBER: zod_1.z.string().trim().default(""),
    ABYSSINIA_ACCOUNT_NAME: zod_1.z.string().trim().default(""),
    ABYSSINIA_ACCOUNT_NUMBER: zod_1.z.string().trim().default(""),
    UPLOAD_DIR: zod_1.z.string().default("./uploads"),
});
exports.env = schema.parse(process.env);
