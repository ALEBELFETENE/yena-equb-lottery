import { z } from "zod";
import dotenv from "dotenv";
import type { SignOptions } from "jsonwebtoken";

dotenv.config({ path: process.env.DOTENV_CONFIG_PATH || ".env.local" });

const jwtExpiresIn = z
  .string()
  .regex(/^\d+(ms|s|m|h|d|w|y)$/, "JWT_EXPIRES_IN must be a duration such as 15m or 7d")
  .default("7d")
  .transform((value) => value as SignOptions["expiresIn"]);

const schema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string(),
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_SECRET_KEY: z.string().min(1).optional(),
  SUPABASE_PRIZE_BUCKET: z.string().default("prize-images"),
  SUPABASE_PAYMENT_BUCKET: z.string().default("payment-proofs"),
  JWT_SECRET: z
    .string()
    .min(32, "JWT_SECRET must be at least 32 characters")
    .refine(
      (secret) => !/(replace[-_ ]?with|change[-_ ]?me)/i.test(secret),
      "JWT_SECRET must not be an example placeholder"
    ),
  JWT_EXPIRES_IN: jwtExpiresIn,
  TELEBIRR_VERIFY_URL: z.string().url(),
  TELEBIRR_RECEIVER_NAME: z.string().trim().default(""),
  TELEBIRR_RECEIVER_PHONE: z.string().trim().default(""),
  CBE_ACCOUNT_NAME: z.string().trim().default(""),
  CBE_ACCOUNT_NUMBER: z.string().trim().default(""),
  ABYSSINIA_ACCOUNT_NAME: z.string().trim().default(""),
  ABYSSINIA_ACCOUNT_NUMBER: z.string().trim().default(""),
  UPLOAD_DIR: z.string().default("./uploads"),
}).superRefine((values, context) => {
  if (process.env.VERCEL === "1" && (!values.SUPABASE_URL || !values.SUPABASE_SECRET_KEY)) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "SUPABASE_URL and SUPABASE_SECRET_KEY are required when deploying the API to Vercel",
      path: ["SUPABASE_SECRET_KEY"],
    });
  }
  if (Boolean(values.SUPABASE_URL) !== Boolean(values.SUPABASE_SECRET_KEY)) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "SUPABASE_URL and SUPABASE_SECRET_KEY must be set together",
      path: ["SUPABASE_URL"],
    });
  }
});

export const env = schema.parse(process.env);
