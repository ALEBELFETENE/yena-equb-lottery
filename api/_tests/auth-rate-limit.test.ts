import { afterEach, describe, expect, it } from "@jest/globals";
import request from "supertest";
import { createServer } from "../_src/server";
import { env } from "../_src/config/env";
import { ipKeyGenerator } from "express-rate-limit";
import {
  adminLoginLimiter,
  otpRequestLimiter,
  otpVerifyLimiter,
} from "../_src/middleware/auth-rate-limit.middleware";

describe("Authentication rate limits", () => {
  afterEach(async () => {
    const key = ipKeyGenerator("::ffff:127.0.0.1");
    await Promise.all([
      otpRequestLimiter.resetKey(key),
      otpVerifyLimiter.resetKey(key),
      adminLoginLimiter.resetKey(key),
    ]);
  });

  it("limits repeated OTP requests from one client", async () => {
    const app = createServer();
    for (let attempt = 0; attempt < 5; attempt++) {
      await request(app)
        .post("/api/auth/request-otp")
        .send({ phone: "invalid" })
        .expect(400);
    }

    await request(app)
      .post("/api/auth/request-otp")
      .send({ phone: "invalid" })
      .expect(429)
      .expect({ error: "Too many OTP requests. Try again later." });
  });

  it("does not throttle local development sign-in attempts", async () => {
    const originalEnvironment = env.NODE_ENV;
    env.NODE_ENV = "development";
    try {
      const app = createServer();
      for (let attempt = 0; attempt < 12; attempt++) {
        await request(app)
          .post("/api/auth/login")
          .send({ phone: "invalid", password: "password" })
          .expect(401);
      }
    } finally {
      env.NODE_ENV = originalEnvironment;
    }
  });
});
