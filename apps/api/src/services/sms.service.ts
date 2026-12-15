import axios from "axios";
import { logger } from "../config/logger";
import { HttpError } from "../utils/httpError";

export const smsService = {
  async send(phone: string, message: string) {
    // 🔧 DEV STUB — prints to console. Replace with AfroMessage below in prod.
    if (process.env.NODE_ENV !== "production") {
      console.log(`📱 SMS → ${phone}: ${message}`);
      return;
    }

    const apiKey = process.env.AFRO_SMS_API_KEY;
    const senderId = process.env.AFRO_SMS_FROM;
    const senderName = process.env.AFRO_SMS_SENDER;
    const hasPlaceholder = [apiKey, senderId, senderName]
      .some((value) => value && /(replace[-_ ]?with|change[-_ ]?me)/i.test(value));
    if (!apiKey || !senderId || !senderName || hasPlaceholder) {
      logger.error("SMS credentials are not configured");
      throw new HttpError(503, "OTP delivery is not configured");
    }

    try {
      const response = await axios.post(
        "https://api.afromessage.com/api/send",
        { from: senderId, sender: senderName, to: phone, message },
        { headers: { Authorization: `Bearer ${apiKey}` } }
      );
      if (response.data?.acknowledge !== "success") {
        logger.error(
          { acknowledge: response.data?.acknowledge ?? "missing" },
          "SMS provider rejected the message"
        );
        throw new HttpError(502, "OTP delivery failed");
      }
    } catch (err: unknown) {
      if (err instanceof HttpError) throw err;
      const message = err instanceof Error ? err.message : "Unknown SMS provider error";
      logger.error({ err: message, phone }, "SMS send failed");
      throw new HttpError(502, "OTP delivery failed");
    }
  },
};