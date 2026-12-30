import { afterEach, describe, expect, it, jest } from "@jest/globals";
import axios from "axios";
import { smsService } from "../_src/services/sms.service";

const originalEnv = {
  NODE_ENV: process.env.NODE_ENV,
  AFRO_SMS_API_KEY: process.env.AFRO_SMS_API_KEY,
  AFRO_SMS_FROM: process.env.AFRO_SMS_FROM,
  AFRO_SMS_SENDER: process.env.AFRO_SMS_SENDER,
};

function setProductionSmsConfig() {
  process.env.NODE_ENV = "production";
  process.env.AFRO_SMS_API_KEY = "test-api-key";
  process.env.AFRO_SMS_FROM = "identifier-id";
  process.env.AFRO_SMS_SENDER = "Raffle System";
}

describe("AfroMessage SMS delivery", () => {
  afterEach(() => {
    jest.restoreAllMocks();
    process.env.NODE_ENV = originalEnv.NODE_ENV;
    process.env.AFRO_SMS_API_KEY = originalEnv.AFRO_SMS_API_KEY;
    process.env.AFRO_SMS_FROM = originalEnv.AFRO_SMS_FROM;
    process.env.AFRO_SMS_SENDER = originalEnv.AFRO_SMS_SENDER;
  });

  it("sends the identifier and approved sender name and requires provider acknowledgment", async () => {
    setProductionSmsConfig();
    const post = jest.spyOn(axios, "post").mockResolvedValue({
      data: { acknowledge: "success" },
    } as never);

    await expect(smsService.send("+251911000000", "Your raffle OTP: 123456"))
      .resolves.toBeUndefined();

    expect(post).toHaveBeenCalledWith(
      "https://api.afromessage.com/api/send",
      {
        from: "identifier-id",
        sender: "Raffle System",
        to: "+251911000000",
        message: "Your raffle OTP: 123456",
      },
      { headers: { Authorization: "Bearer test-api-key" } }
    );
  });

  it("rejects provider responses that do not acknowledge the message", async () => {
    setProductionSmsConfig();
    jest.spyOn(axios, "post").mockResolvedValue({
      data: { acknowledge: "error" },
    } as never);

    await expect(smsService.send("+251911000000", "OTP"))
      .rejects.toMatchObject({ status: 502, message: "OTP delivery failed" });
  });

  it("requires the sender identifier before attempting a production send", async () => {
    setProductionSmsConfig();
    delete process.env.AFRO_SMS_FROM;
    const post = jest.spyOn(axios, "post");

    await expect(smsService.send("+251911000000", "OTP"))
      .rejects.toMatchObject({ status: 503, message: "OTP delivery is not configured" });
    expect(post).not.toHaveBeenCalled();
  });
});
