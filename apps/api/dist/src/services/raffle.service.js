"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.raffleService = void 0;
const client_1 = require("@prisma/client");
const db_1 = require("../config/db");
const httpError_1 = require("../utils/httpError");
const ORDER_HOLD_MS = 15 * 60 * 1000;
exports.raffleService = {
    /** Admin: create a new raffle (starts as draft) */
    async create(input) {
        if (input.ticketPrice <= 0)
            throw new httpError_1.HttpError(400, "Ticket price must be > 0");
        if (input.totalTickets <= 0)
            throw new httpError_1.HttpError(400, "Total tickets must be > 0");
        if (input.salesEndAt <= new Date())
            throw new httpError_1.HttpError(400, "salesEndAt must be future");
        if (input.drawAt && input.drawAt < input.salesEndAt) {
            throw new httpError_1.HttpError(400, "drawAt must not be before salesEndAt");
        }
        return db_1.prisma.raffle.create({
            data: {
                title: input.title,
                description: input.description,
                itemType: input.itemType,
                itemDetails: input.itemDetails,
                ticketPrice: input.ticketPrice,
                totalTickets: input.totalTickets,
                salesEndAt: input.salesEndAt,
                drawAt: input.drawAt,
                status: "draft",
            },
        });
    },
    /** Admin: publish draft → active (opens sales) */
    async activate(raffleId) {
        const now = new Date();
        const result = await db_1.prisma.raffle.updateMany({
            where: { id: raffleId, status: "draft", salesEndAt: { gt: now } },
            data: { status: "active" },
        });
        if (result.count === 1) {
            return db_1.prisma.raffle.findUniqueOrThrow({ where: { id: raffleId } });
        }
        const raffle = await db_1.prisma.raffle.findUnique({ where: { id: raffleId } });
        if (!raffle)
            throw new httpError_1.HttpError(404, "ዕጣው አልተገኘም");
        if (raffle.status !== "draft")
            throw new httpError_1.HttpError(400, "Only drafts can be activated");
        throw new httpError_1.HttpError(400, "salesEndAt already passed");
    },
    /** Admin: update a draft or active raffle (limited fields) */
    async update(raffleId, patch) {
        const raffle = await db_1.prisma.raffle.findUnique({ where: { id: raffleId } });
        if (!raffle)
            throw new httpError_1.HttpError(404, "ዕጣው አልተገኘም");
        if (["drawn", "cancelled"].includes(raffle.status)) {
            throw new httpError_1.HttpError(400, "የተጠናቀቀ ዕጣ ማሻሻል አይቻልም");
        }
        if (patch.salesEndAt && patch.salesEndAt <= new Date()) {
            throw new httpError_1.HttpError(400, "salesEndAt must be future");
        }
        const effectiveSalesEndAt = patch.salesEndAt ?? raffle.salesEndAt;
        const effectiveDrawAt = patch.drawAt === undefined ? raffle.drawAt : patch.drawAt;
        if (effectiveDrawAt && effectiveDrawAt < effectiveSalesEndAt) {
            throw new httpError_1.HttpError(400, "drawAt must not be before salesEndAt");
        }
        // Once active, ticket price and totalTickets are frozen
        return db_1.prisma.raffle.update({ where: { id: raffleId }, data: patch });
    },
    /** Public: list raffles awaiting their draw or still accepting entries */
    async listActive() {
        return db_1.prisma.raffle.findMany({
            where: { status: { in: ["active", "closed"] } },
            orderBy: { createdAt: "desc" },
        });
    },
    /** Public: get one raffle with live ticket count */
    async getPublic(raffleId) {
        const raffle = await db_1.prisma.raffle.findUnique({ where: { id: raffleId } });
        if (!raffle || raffle.status === "draft")
            throw new httpError_1.HttpError(404, "ዕጣው አልተገኘም");
        const sold = await db_1.prisma.ticket.count({ where: { raffleId } });
        return { ...raffle, ticketsSold: sold, remaining: raffle.totalTickets - sold };
    },
    /** Admin: cancel raffle (refunds handled separately) */
    async cancel(raffleId) {
        return db_1.prisma.$transaction(async (tx) => {
            const locked = await tx.$queryRaw `
        SELECT id FROM "Raffle" WHERE id = ${raffleId} FOR UPDATE
      `;
            if (locked.length === 0)
                throw new httpError_1.HttpError(404, "ዕጣው አልተገኘም");
            const raffle = await tx.raffle.findUnique({ where: { id: raffleId } });
            if (!raffle)
                throw new httpError_1.HttpError(404, "ዕጣው አልተገኘም");
            if (raffle.status === "drawn")
                throw new httpError_1.HttpError(400, "Cannot cancel a drawn raffle");
            if (raffle.status === "closed") {
                throw new httpError_1.HttpError(400, "የድልድል ዝግጅት ከተጀመረ በኋላ ዕጣውን መሰረዝ አይቻልም");
            }
            if (raffle.status === "cancelled")
                throw new httpError_1.HttpError(400, "ዕጣው አስቀድሞ ተሰርዟል");
            const cutoff = new Date(Date.now() - ORDER_HOLD_MS);
            await tx.order.updateMany({
                where: { raffleId, status: "pending", createdAt: { lt: cutoff } },
                data: { status: "expired" },
            });
            const [paidOrders, pendingOrders] = await Promise.all([
                tx.order.count({ where: { raffleId, status: "paid" } }),
                tx.order.count({
                    where: {
                        raffleId,
                        OR: [
                            { status: "pending", createdAt: { gte: cutoff } },
                            { status: "review" },
                        ],
                    },
                }),
            ]);
            if (paidOrders > 0) {
                throw new httpError_1.HttpError(409, "የተከፈሉ ትዕዛዞች ያሉበትን ዕጣ መሰረዝ አይቻልም፤ መጀመሪያ ተመላሽ ክፍያዎችን ያከናውኑ");
            }
            if (pendingOrders > 0) {
                throw new httpError_1.HttpError(409, "Resolve pending orders and payment reviews before cancelling the raffle");
            }
            return tx.raffle.update({
                where: { id: raffleId },
                data: { status: "cancelled" },
            });
        }, { isolationLevel: client_1.Prisma.TransactionIsolationLevel.Serializable });
    },
};
