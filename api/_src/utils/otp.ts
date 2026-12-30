import crypto from "crypto";
import { env } from "../config/env";

const OTP_HASH_PREFIX = "hmac-sha256:";

export function hashOtp(code: string): string {
  const digest = crypto.createHmac("sha256", env.JWT_SECRET).update(code).digest("hex");
  return `${OTP_HASH_PREFIX}${digest}`;
}

export function verifyOtp(code: string, storedValue: string): boolean {
  if (!storedValue.startsWith(OTP_HASH_PREFIX)) return false;
  const storedDigest = storedValue.slice(OTP_HASH_PREFIX.length);
  if (!/^[a-f0-9]{64}$/i.test(storedDigest)) return false;

  const expected = Buffer.from(storedDigest, "hex");
  const actual = Buffer.from(hashOtp(code).slice(OTP_HASH_PREFIX.length), "hex");
  return crypto.timingSafeEqual(actual, expected);
}
