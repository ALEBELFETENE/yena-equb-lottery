"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.raffleController = void 0;
const crypto_1 = require("crypto");
const promises_1 = require("fs/promises");
const path_1 = require("path");
const db_1 = require("../config/db");
const env_1 = require("../config/env");
const raffle_service_1 = require("../services/raffle.service");
const asyncHandler_1 = require("../utils/asyncHandler");
const httpError_1 = require("../utils/httpError");
function parseDate(value, field) {
    if (typeof value !== "string" && !(value instanceof Date)) {
        throw new httpError_1.HttpError(400, `${field} must be a valid date`);
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime()))
        throw new httpError_1.HttpError(400, `${field} must be a valid date`);
    return date;
}
exports.raffleController = {
    listActive: (0, asyncHandler_1.asyncHandler)(async (_req, res) => {
        res.json(await raffle_service_1.raffleService.listActive());
    }),
    getPublic: (0, asyncHandler_1.asyncHandler)(async (req, res) => {
        res.json(await raffle_service_1.raffleService.getPublic(req.params.id));
    }),
    adminList: (0, asyncHandler_1.asyncHandler)(async (_req, res) => {
        res.json(await db_1.prisma.raffle.findMany({ orderBy: { createdAt: "desc" }, take: 200 }));
    }),
    adminGet: (0, asyncHandler_1.asyncHandler)(async (req, res) => {
        const raffle = await db_1.prisma.raffle.findUnique({ where: { id: req.params.id } });
        if (!raffle)
            throw new httpError_1.HttpError(404, "ዕጣው አልተገኘም");
        res.json(raffle);
    }),
    uploadPhoto: (0, asyncHandler_1.asyncHandler)(async (req, res) => {
        if (!req.file)
            throw new httpError_1.HttpError(400, "Prize image is required");
        const raffle = await db_1.prisma.raffle.findUnique({ where: { id: req.params.id } });
        if (!raffle)
            throw new httpError_1.HttpError(404, "ዕጣው አልተገኘም");
        if (["drawn", "cancelled"].includes(raffle.status)) {
            throw new httpError_1.HttpError(400, "Cannot change the image of a finished raffle");
        }
        let extension;
        if (req.file.mimetype === "image/jpeg" && req.file.buffer.length >= 3 &&
            req.file.buffer[0] === 0xff && req.file.buffer[1] === 0xd8 && req.file.buffer[2] === 0xff)
            extension = ".jpg";
        else if (req.file.mimetype === "image/png" && req.file.buffer.length >= 8 &&
            req.file.buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
            extension = ".png";
        else if (req.file.mimetype === "image/webp" && req.file.buffer.length >= 12 &&
            req.file.buffer.toString("ascii", 0, 4) === "RIFF" &&
            req.file.buffer.toString("ascii", 8, 12) === "WEBP")
            extension = ".webp";
        else
            throw new httpError_1.HttpError(400, "Uploaded file is not a valid JPEG, PNG, or WebP image");
        const filename = `${(0, crypto_1.randomUUID)()}${extension}`;
        const directory = (0, path_1.resolve)(env_1.env.UPLOAD_DIR, "prizes");
        const filePath = (0, path_1.resolve)(directory, filename);
        await (0, promises_1.mkdir)(directory, { recursive: true });
        await (0, promises_1.writeFile)(filePath, req.file.buffer, { flag: "wx" });
        const oldDetails = raffle.itemDetails && typeof raffle.itemDetails === "object" && !Array.isArray(raffle.itemDetails)
            ? raffle.itemDetails
            : {};
        const photoUrl = `/prize-images/${filename}`;
        try {
            const updated = await db_1.prisma.raffle.update({
                where: { id: raffle.id },
                data: { itemDetails: { ...oldDetails, photos: [photoUrl] } },
            });
            res.json(updated);
        }
        catch (error) {
            await (0, promises_1.unlink)(filePath).catch(() => undefined);
            throw error;
        }
    }),
    create: (0, asyncHandler_1.asyncHandler)(async (req, res) => {
        const { title, description, itemType, itemDetails, ticketPrice, totalTickets, salesEndAt, drawAt } = req.body;
        if (typeof title !== "string" || !title.trim())
            throw new httpError_1.HttpError(400, "title is required");
        if (itemType !== "car" && itemType !== "house" && itemType !== "birr") {
            throw new httpError_1.HttpError(400, "Invalid itemType");
        }
        if (typeof itemDetails !== "object" || itemDetails === null || Array.isArray(itemDetails)) {
            throw new httpError_1.HttpError(400, "itemDetails must be an object");
        }
        if (typeof ticketPrice !== "number" || !Number.isFinite(ticketPrice)) {
            throw new httpError_1.HttpError(400, "ticketPrice must be a number");
        }
        if (!Number.isInteger(totalTickets))
            throw new httpError_1.HttpError(400, "totalTickets must be an integer");
        res.status(201).json(await raffle_service_1.raffleService.create({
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
    activate: (0, asyncHandler_1.asyncHandler)(async (req, res) => {
        res.json(await raffle_service_1.raffleService.activate(req.params.id));
    }),
    update: (0, asyncHandler_1.asyncHandler)(async (req, res) => {
        const body = req.body;
        if (!body || typeof body !== "object" || Array.isArray(body)) {
            throw new httpError_1.HttpError(400, "Update body must be an object");
        }
        const allowedFields = new Set(["title", "description", "itemDetails", "salesEndAt", "drawAt"]);
        const unsupportedFields = Object.keys(body).filter((field) => !allowedFields.has(field));
        if (unsupportedFields.length > 0) {
            throw new httpError_1.HttpError(400, `Unsupported ዕጣ fields: ${unsupportedFields.join(", ")}`);
        }
        if (Object.keys(body).length === 0)
            throw new httpError_1.HttpError(400, "At least one field is required");
        const patch = {};
        if (body.title !== undefined) {
            if (typeof body.title !== "string" || !body.title.trim()) {
                throw new httpError_1.HttpError(400, "title must be a non-empty string");
            }
            patch.title = body.title.trim();
        }
        if (body.description !== undefined) {
            if (typeof body.description !== "string") {
                throw new httpError_1.HttpError(400, "description must be a string");
            }
            patch.description = body.description;
        }
        if (body.itemDetails !== undefined) {
            if (typeof body.itemDetails !== "object" || body.itemDetails === null || Array.isArray(body.itemDetails)) {
                throw new httpError_1.HttpError(400, "itemDetails must be an object");
            }
            patch.itemDetails = body.itemDetails;
        }
        if (body.salesEndAt !== undefined)
            patch.salesEndAt = parseDate(body.salesEndAt, "salesEndAt");
        if (body.drawAt === null)
            patch.drawAt = null;
        else if (body.drawAt !== undefined)
            patch.drawAt = parseDate(body.drawAt, "drawAt");
        res.json(await raffle_service_1.raffleService.update(req.params.id, patch));
    }),
    cancel: (0, asyncHandler_1.asyncHandler)(async (req, res) => {
        res.json(await raffle_service_1.raffleService.cancel(req.params.id));
    }),
};
