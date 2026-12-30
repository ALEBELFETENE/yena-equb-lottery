import { describe, expect, it } from "@jest/globals";
import { getAdminSeedConfig } from "../_src/utils/admin-seed-config";

describe("admin seed configuration", () => {
  it("accepts a configured Ethiopian admin phone and non-placeholder password", () => {
    expect(getAdminSeedConfig({
      ADMIN_PHONE: "+251911000001",
      ADMIN_PASSWORD: "a-unique-admin-password",
    })).toEqual({
      phone: "+251911000001",
      password: "a-unique-admin-password",
    });
  });

  it("rejects the example admin phone and password", () => {
    expect(() => getAdminSeedConfig({
      ADMIN_PHONE: "replace-with-your-admin-phone",
      ADMIN_PASSWORD: "replace-with-a-unique-password-at-least-12-characters",
    })).toThrow("Set ADMIN_PHONE");
  });

  it("rejects missing or short passwords", () => {
    for (const password of [undefined, "short"]) {
      expect(() => getAdminSeedConfig({
        ADMIN_PHONE: "+251911000001",
        ADMIN_PASSWORD: password,
      })).toThrow("ADMIN_PASSWORD");
    }
  });
});
