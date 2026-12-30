import { Request, Response } from "express";
import { randomUUID } from "crypto";
import { mkdir, unlink, writeFile } from "fs/promises";
import { resolve } from "path";
import { prisma } from "../config/db";
import { env } from "../config/env";
import { raffleService } from "../services/raffle.service";
import { asyncHandler } from "../utils/asyncHandler";
import { HttpError } from "../utils/httpError";
import { storageService } from "../services/storage.service";

function parseDate(value: unknown, field: string): Date {
  if (typeof value !== "string" && !(value instanceof Date)) {
    throw new HttpError(400, `${field} must be a valid date`);
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new HttpError(400, `${field} must be a valid date`);
  return date;
}

export const raffleController = {
  listActive: asyncHandler(async (_req: Request, res: Response) => {
    res.json(await raffleService.listActive());
  }),

  listWinners: asyncHandler(async (_req: Request, res: Response) => {
    res.json(await raffleService.listWinners());
  }),

  getPublic: asyncHandler(async (req: Request, res: Response) => {
    res.json(await raffleService.getPublic(req.params.id));
  }),

  adminList: asyncHandler(async (_req: Request, res: Response) => {
    res.json(await prisma.raffle.findMany({ orderBy: { createdAt: "desc" }, take: 200 }));
  }),

  adminGet: asyncHandler(async (req: Request, res: Response) => {
    const raffle = await prisma.raffle.findUnique({ where: { id: req.params.id } });
    if (!raffle) throw new HttpError(404, "ዕጣው አልተገኘም");
    res.json(raffle);
  }),

  uploadPhoto: asyncHandler(async (req: Request, res: Response) => {
    if (!req.file) throw new HttpError(400, "Prize image is required");
    const raffle = await prisma.raffle.findUnique({ where: { id: req.params.id } });
    if (!raffle) throw new HttpError(404, "ዕጣው አልተገኘም");
    if (["drawn", "cancelled"].includes(raffle.status)) {
      throw new HttpError(400, "Cannot change the image of a finished raffle");
    }

    let extension: string;
    if (
      req.file.mimetype === "image/jpeg" && req.file.buffer.length >= 3 &&
      req.file.buffer[0] === 0xff && req.file.buffer[1] === 0xd8 && req.file.buffer[2] === 0xff
    ) extension = ".jpg";
    else if (
      req.file.mimetype === "image/png" && req.file.buffer.length >= 8 &&
      req.file.buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    ) extension = ".png";
    else if (
      req.file.mimetype === "image/webp" && req.file.buffer.length >= 12 &&
      req.file.buffer.toString("ascii", 0, 4) === "RIFF" &&
      req.file.buffer.toString("ascii", 8, 12) === "WEBP"
    ) extension = ".webp";
    else throw new HttpError(400, "Uploaded file is not a valid JPEG, PNG, or WebP image");

    const filename = `${randomUUID()}${extension}`;
    const directory = resolve(env.UPLOAD_DIR, "prizes");
    const filePath = resolve(directory, filename);
    if (storageService.isConfigured()) {
      await storageService.upload(env.SUPABASE_PRIZE_BUCKET, filename, req.file.buffer, req.file.mimetype);
    } else {
      if (process.env.VERCEL === "1") {
        throw new HttpError(503, "Cloud storage is not configured");
      }
      await mkdir(directory, { recursive: true });
      await writeFile(filePath, req.file.buffer, { flag: "wx" });
    }

    const oldDetails = raffle.itemDetails && typeof raffle.itemDetails === "object" && !Array.isArray(raffle.itemDetails)
      ? raffle.itemDetails as Record<string, unknown>
      : {};
    const photoUrl = storageService.isConfigured()
      ? storageService.publicUrl(env.SUPABASE_PRIZE_BUCKET, filename)
      : `/prize-images/${filename}`;
    try {
      const updated = await prisma.raffle.update({
        where: { id: raffle.id },
        data: { itemDetails: { ...oldDetails, photos: [photoUrl] } },
      });
      res.json(updated);
    } catch (error) {
      if (storageService.isConfigured()) {
        await storageService.remove(env.SUPABASE_PRIZE_BUCKET, filename).catch(() => undefined);
      } else {
        await unlink(filePath).catch(() => undefined);
      }
      throw error;
    }
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const { title, description, itemType, itemDetails, ticketPrice, totalTickets, salesEndAt, drawAt } = req.body;
    if (typeof title !== "string" || !title.trim()) throw new HttpError(400, "title is required");
    if (itemType !== "car" && itemType !== "house" && itemType !== "birr") {
      throw new HttpError(400, "Invalid itemType");
    }
    if (typeof itemDetails !== "object" || itemDetails === null || Array.isArray(itemDetails)) {
      throw new HttpError(400, "itemDetails must be an object");
    }
    if (typeof ticketPrice !== "number" || !Number.isFinite(ticketPrice)) {
      throw new HttpError(400, "ticketPrice must be a number");
    }
    if (!Number.isInteger(totalTickets)) throw new HttpError(400, "totalTickets must be an integer");
    res.status(201).json(await raffleService.create({
      title: title.trim(),
      description,
      itemType,
      itemDetails,
      ticketPrice,
      totalTickets,
      salesEndAt: parseDate(salesEndAt, "salesEndAt"),
      ...(drawAt !== undefined && { drawAt: parseDate(drawAt, "drawAt") }),
    }));
  }),

  activate: asyncHandler(async (req: Request, res: Response) => {
    res.json(await raffleService.activate(req.params.id));
  }),

  update: asyncHandler(async (req: Request, res: Response) => {
    const body = req.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw new HttpError(400, "Update body must be an object");
    }

    const allowedFields = new Set(["title", "description", "itemDetails", "salesEndAt", "drawAt"]);
    const unsupportedFields = Object.keys(body).filter((field) => !allowedFields.has(field));
    if (unsupportedFields.length > 0) {
      throw new HttpError(400, `Unsupported raffle fields: ${unsupportedFields.join(", ")}`);
    }
    if (Object.keys(body).length === 0) throw new HttpError(400, "At least one field is required");

    const patch: {
      title?: string;
      description?: string;
      itemDetails?: object;
      salesEndAt?: Date;
      drawAt?: Date | null;
    } = {};
    if (body.title !== undefined) {
      if (typeof body.title !== "string" || !body.title.trim()) {
        throw new HttpError(400, "title must be a non-empty string");
      }
      patch.title = body.title.trim();
    }
    if (body.description !== undefined) {
      if (typeof body.description !== "string") {
        throw new HttpError(400, "description must be a string");
      }
      patch.description = body.description;
    }
    if (body.itemDetails !== undefined) {
      if (typeof body.itemDetails !== "object" || body.itemDetails === null || Array.isArray(body.itemDetails)) {
        throw new HttpError(400, "itemDetails must be an object");
      }
      patch.itemDetails = body.itemDetails;
    }
    if (body.salesEndAt !== undefined) patch.salesEndAt = parseDate(body.salesEndAt, "salesEndAt");
    if (body.drawAt === null) patch.drawAt = null;
    else if (body.drawAt !== undefined) patch.drawAt = parseDate(body.drawAt, "drawAt");

    res.json(await raffleService.update(req.params.id, patch));
  }),

  cancel: asyncHandler(async (req: Request, res: Response) => {
    res.json(await raffleService.cancel(req.params.id));
  }),
};
