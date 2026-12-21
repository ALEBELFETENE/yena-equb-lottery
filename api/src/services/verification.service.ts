import axios from "axios";
import { env } from "../config/env";
import { logger } from "../config/logger";
import { HttpError } from "../utils/httpError";

export type VerifyInput = {
  reference: string;       // e.g. "CE12345678" — extracted from screenshot or typed
  expectedAmount: number;  // order.amount
};

export type VerifyResult = {
  ok: boolean;
  transactionRef: string;
  paidAmount: number;
  receiverName: string;
  reason?: string;
};

export const verificationService = {
  /**
   * Extracts a Telebirr reference from raw text (from OCR or user input).
   * Telebirr refs look like: FT + 8-10 alphanumerics, or CE + digits.
   */
  extractReference(rawText: string): string | null {
    const match = rawText.match(/\b(FT[A-Z0-9]{8,12}|CE[0-9]{6,12})\b/i);
    return match ? match[1].toUpperCase() : null;
  },

  /**
   * Verifies a Telebirr reference against the official receipt endpoint.
   * Note: endpoint is geo-restricted — run this server from Ethiopia.
   */
  async verifyTelebirr(input: VerifyInput): Promise<VerifyResult> {
    const ref = this.extractReference(input.reference);
    if (!ref) throw new HttpError(400, "Invalid Telebirr transaction reference");
    if (!Number.isFinite(input.expectedAmount) || input.expectedAmount <= 0) {
      throw new HttpError(400, "Expected payment amount must be positive");
    }

    try {
      const baseUrl = env.TELEBIRR_VERIFY_URL.endsWith("/")
        ? env.TELEBIRR_VERIFY_URL
        : `${env.TELEBIRR_VERIFY_URL}/`;
      const res = await axios.get(new URL(encodeURIComponent(ref), baseUrl).toString(), {
        timeout: 15_000,
        headers: { "User-Agent": "Mozilla/5.0 RaffleSystem/1.0" },
      });

      if (typeof res.data !== "string") {
        throw new HttpError(502, "Payment receipt response could not be validated");
      }
      const html = res.data;
      const referencePattern = new RegExp(`\\b${ref}\\b`, "i");
      if (!referencePattern.test(html)) {
        throw new HttpError(502, "Payment receipt did not confirm the transaction reference");
      }

      const amountMatch = html.match(/(?:Amount|የክፍያ መጠን)[^\d]*([\d,]+(?:\.\d{1,2})?)/i);
      if (!amountMatch) {
        throw new HttpError(502, "Payment receipt amount could not be validated");
      }
      const paidAmount = Number(amountMatch[1].replace(/,/g, ""));
      if (!Number.isFinite(paidAmount)) {
        throw new HttpError(502, "Payment receipt amount could not be validated");
      }

      const receiverMatch = html.match(
        /(?:To|Receiver|ተቀባይ)\s*:?\s*(?:<\/[^>]+>\s*)?<[^>]*>\s*([^<]+)/i
      );
      const receiverName = receiverMatch ? receiverMatch[1].trim() : "Unknown";

      if (normalizeReceiverName(receiverName) !== normalizeReceiverName(env.TELEBIRR_RECEIVER_NAME)) {
        return { ok: false, transactionRef: ref, paidAmount, receiverName, reason: "Receiver mismatch" };
      }

      if (Math.round(paidAmount * 100) !== Math.round(input.expectedAmount * 100)) {
        return { ok: false, transactionRef: ref, paidAmount, receiverName, reason: "Amount mismatch" };
      }

      return { ok: true, transactionRef: ref, paidAmount, receiverName };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Unknown verification error";
      logger.warn({ err: message, ref }, "Telebirr verify failed");
      if (err instanceof HttpError) throw err;
      if (axios.isAxiosError(err) && err.response?.status === 404) {
        throw new HttpError(400, "Transaction reference not found");
      }
      throw new HttpError(502, "Payment verification service unreachable");
    }
  },
};

function normalizeReceiverName(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}