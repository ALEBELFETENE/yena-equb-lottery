import { describe, expect, it } from "@jest/globals";
import { hashOtp, verifyOtp } from "../_src/utils/otp";

describe("OTP storage", () => {
  it("stores an HMAC digest rather than the submitted code", () => {
    const stored = hashOtp("123456");
    expect(stored).not.toContain("123456");
    expect(stored).toMatch(/^hmac-sha256:[a-f0-9]{64}$/);
  });

  it("accepts only the code matching the stored digest", () => {
    const stored = hashOtp("123456");
    expect(verifyOtp("123456", stored)).toBe(true);
    expect(verifyOtp("654321", stored)).toBe(false);
    expect(verifyOtp("123456", "123456")).toBe(false);
  });
});
