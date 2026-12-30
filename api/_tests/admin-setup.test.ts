import { afterEach, describe, expect, it, jest } from "@jest/globals";
import request from "supertest";
import { env } from "../_src/config/env";
import { createServer } from "../_src/server";
import { authService } from "../_src/services/auth.service";

describe("First admin setup", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("reports setup as available when no admin exists on localhost", async () => {
    jest.spyOn(authService, "adminSetupAvailable").mockResolvedValue(true);

    await request(createServer())
      .get("/api/auth/admin/setup-status")
      .expect(200)
      .expect({ available: true });
  });

  it("creates the first admin and returns a login token", async () => {
    const result = {
      token: "admin-token",
      user: { id: "admin-id", phone: "+251911234567", role: "admin" },
    };
    const createFirstAdmin = jest
      .spyOn(authService, "createFirstAdmin")
      .mockResolvedValue(result);

    await request(createServer())
      .post("/api/auth/admin/setup")
      .send({
        phone: "0911234567",
        password: "A-strong-password-123",
        confirmPassword: "A-strong-password-123",
      })
      .expect(201)
      .expect({ token: "admin-token", user: result.user });

    expect(createFirstAdmin).toHaveBeenCalledWith("0911234567", "A-strong-password-123");
  });

  it("rejects mismatched passwords without creating an account", async () => {
    const createFirstAdmin = jest.spyOn(authService, "createFirstAdmin");

    await request(createServer())
      .post("/api/auth/admin/setup")
      .send({
        phone: "+251911234567",
        password: "A-strong-password-123",
        confirmPassword: "different-password",
      })
      .expect(400)
      .expect({ error: "Passwords do not match" });

    expect(createFirstAdmin).not.toHaveBeenCalled();
  });

  it("does not expose setup outside development", async () => {
    const originalEnvironment = env.NODE_ENV;
    env.NODE_ENV = "production";
    try {
      const app = createServer();
      await request(app)
        .get("/api/auth/admin/setup-status")
        .expect(200)
        .expect({ available: false });
      await request(app)
        .post("/api/auth/admin/setup")
        .send({
          phone: "+251911234567",
          password: "A-strong-password-123",
          confirmPassword: "A-strong-password-123",
        })
        .expect(404);
    } finally {
      env.NODE_ENV = originalEnvironment;
    }
  });
});
