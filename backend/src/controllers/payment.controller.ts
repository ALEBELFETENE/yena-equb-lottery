import { randomUUID } from "crypto";
import { mkdir, unlink, writeFile } from "fs/promises";
import { resolve } from "path";
import { Request, Response } from "express";
import { prisma } from "../config/db";
import { asyncHandler } from "../utils/asyncHandler";
import { HttpError } from "../utils/httpError";
import { env } from "../config/env";
import { logger } from "../config/logger";
import { storageService } from "../services/storage.service";

const ORDER_HOLD_MS = 15 * 60 * 1000;

const paymentMethods = () => [
  ...(env.TELEBIRR_RECEIVER_NAME
    ? [{
        id: "telebirr",
        label: "Telebirr",
        recipientName: env.TELEBIRR_RECEIVER_NAME,
        accountNumber: env.TELEBIRR_RECEIVER_PHONE || null,
      }]
    : []),
  ...(env.CBE_ACCOUNT_NAME && env.CBE_ACCOUNT_NUMBER
    ? [{
        id: "cbe",
        label: "Commercial Bank of Ethiopia",
        recipientName: env.CBE_ACCOUNT_NAME,
        accountNumber: env.CBE_ACCOUNT_NUMBER,
      }]
    : []),
  ...(env.ABYSSINIA_ACCOUNT_NAME && env.ABYSSINIA_ACCOUNT_NUMBER
    ? [{
        id: "abyssinia",
        label: "Abyssinia Bank",
        recipientName: env.ABYSSINIA_ACCOUNT_NAME,
        accountNumber: env.ABYSSINIA_ACCOUNT_NUMBER,
      }]
    : []),
];

function identifyImage(buffer: Buffer, mimeType: string) {
  if (
    mimeType === "image/jpeg" &&
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) return { extension: ".jpg" };

  if (
    mimeType === "image/png" &&
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) return { extension: ".png" };

  if (
    mimeType === "image/webp" &&
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) return { extension: ".webp" };

  return null;
}

export const paymentController = {
  instructions: (_req: Request, res: Response) => {
    res.json({ methods: paymentMethods() });
  },

  submitProof: asyncHandler(async (req: Request, res: Response) => {
    const { orderId, paymentMethod, reference } = req.body;
    if (typeof orderId !== "string" || !orderId) {
      throw new HttpError(400, "orderId is required");
    }
    if (typeof paymentMethod !== "string" || !paymentMethods().some((method) => method.id === paymentMethod)) {
      throw new HttpError(400, "Select a configured payment method");
    }
    if (!req.file) throw new HttpError(400, "Payment screenshot is required");
    if (reference !== undefined && (typeof reference !== "string" || reference.trim().length > 128)) {
      throw new HttpError(400, "Transaction reference must be 128 characters or fewer");
    }

    const image = identifyImage(req.file.buffer, req.file.mimetype);
    if (!image) throw new HttpError(400, "The uploaded file is not a valid JPEG, PNG, or WebP image");

    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new HttpError(404, "Order not found");
    if (order.userId !== (req as any).user.id) throw new HttpError(403, "Order belongs to another user");
    if (order.status !== "pending") throw new HttpError(400, "Order is not awaiting payment proof");
    if (order.createdAt.getTime() < Date.now() - ORDER_HOLD_MS) {
      const expired = await prisma.order.updateMany({
        where: {
          id: order.id,
          status: "pending",
          createdAt: { lt: new Date(Date.now() - ORDER_HOLD_MS) },
        },
        data: { status: "expired" },
      });
      if (expired.count !== 1) throw new HttpError(409, "Order is no longer payable");
      throw new HttpError(400, "Order expired");
    }

    const filename = `${randomUUID()}${image.extension}`;
    const filePath = resolve(env.UPLOAD_DIR, filename);
    if (storageService.isConfigured()) {
      await storageService.upload(env.SUPABASE_PAYMENT_BUCKET, filename, req.file.buffer, req.file.mimetype);
    } else {
      await mkdir(env.UPLOAD_DIR, { recursive: true });
      await writeFile(filePath, req.file.buffer, { flag: "wx" });
    }

    const removeUploadedProof = async () => {
      if (storageService.isConfigured()) {
        await storageService.remove(env.SUPABASE_PAYMENT_BUCKET, filename);
      } else {
        await unlink(filePath);
      }
    };

    let updated;
    try {
      updated = await prisma.order.updateMany({
        where: {
          id: order.id,
          userId: order.userId,
          status: "pending",
          createdAt: { gte: new Date(Date.now() - ORDER_HOLD_MS) },
        },
        data: {
          status: "review",
          paymentMethod,
          submittedReference: typeof reference === "string" && reference.trim()
            ? reference.trim()
            : null,
          proofUrl: filename,
        },
      });
    } catch (error) {
      await removeUploadedProof().catch((cleanupError: unknown) => {
        logger.error({ err: cleanupError, filePath }, "Failed to clean up an unlinked payment proof");
      });
      throw error;
    }

    if (updated.count !== 1) {
      await removeUploadedProof().catch((cleanupError: unknown) => {
        logger.error({ err: cleanupError, filePath }, "Failed to clean up an unlinked payment proof");
      });
      throw new HttpError(409, "Order is no longer payable");
    }

    res.status(202).json({ success: true, status: "review" });
  }),
};
