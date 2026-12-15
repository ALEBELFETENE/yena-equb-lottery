"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.drawService = void 0;
const client_1 = require("@prisma/client");
const db_1 = require("../config/db");
const hash_1 = require("../utils/hash");
const httpError_1 = require("../utils/httpError");
const random_service_1 = require("./random.service");
const ORDER_HOLD_MS = 15 * 60 * 1000;
exports.drawService = {
    async prepare(raffleId) {
        return db_1.prisma.$transaction(async (tx) => {
            const locked = await tx.$queryRaw `
        SELECT id FROM "Raffle" WHERE id = ${raffleId} FOR UPDATE
      `;
            if (locked.length === 0)
                throw new httpError_1.HttpError(404, "ዕጣው አልተገኘም");
            const raffle = await tx.raffle.findUnique({ where: { id: raffleId } });
            if (!raffle || raffle.status !== "active")
                throw new httpError_1.HttpError(400, "ዕጣው ንቁ አይደለም");
            const cutoff = new Date(Date.now() - ORDER_HOLD_MS);
            await tx.order.updateMany({
                where: { raffleId, status: "pending", createdAt: { lt: cutoff } },
                data: { status: "expired" },
            });
            const pendingOrders = await tx.order.count({
                where: {
                    raffleId,
                    OR: [
                        { status: "pending", createdAt: { gte: cutoff } },
                        { status: "review" },
                    ],
                },
            });
            if (pendingOrders > 0) {
                throw new httpError_1.HttpError(409, "Resolve pending orders and payment reviews before preparing the draw");
            }
            const tickets = await tx.ticket.findMany({
                where: { raffleId },
                orderBy: { ticketNumber: "asc" },
                select: { ticketNumber: true },
            });
            if (tickets.length === 0)
                throw new httpError_1.HttpError(400, "No tickets sold");
            const ticketListHash = (0, hash_1.sha256)(tickets.map((ticket) => ticket.ticketNumber).join("\n"));
            await tx.raffle.update({ where: { id: raffleId }, data: { status: "closed" } });
            return tx.draw.create({ data: { raffleId, ticketListHash } });
        }, { isolationLevel: client_1.Prisma.TransactionIsolationLevel.Serializable });
    },
    async getProof(raffleId) {
        const draw = await db_1.prisma.draw.findUnique({ where: { raffleId } });
        if (!draw)
            throw new httpError_1.HttpError(404, "ለዚህ ዕጣ የድልድል ውጤት የለም");
        return draw;
    },
    async getPublicProof(raffleId) {
        const draw = await db_1.prisma.draw.findUnique({
            where: { raffleId },
            include: { raffle: { select: { title: true } } },
        });
        if (!draw)
            throw new httpError_1.HttpError(404, "ለዚህ ዕጣ የድልድል ውጤት የለም");
        if (!draw.executedAt)
            throw new httpError_1.HttpError(400, "Draw not yet executed");
        const tickets = await db_1.prisma.ticket.findMany({
            where: { raffleId },
            orderBy: { ticketNumber: "asc" },
            select: { ticketNumber: true },
        });
        const ticketNumbers = tickets.map((ticket) => ticket.ticketNumber);
        if ((0, hash_1.sha256)(ticketNumbers.join("\n")) !== draw.ticketListHash) {
            throw new httpError_1.HttpError(500, "Draw ticket list does not match its published hash");
        }
        return {
            raffleId,
            raffleTitle: draw.raffle.title,
            ticketListHash: draw.ticketListHash,
            randomSeed: draw.randomSeed,
            randomSource: draw.randomSource,
            winnerTicket: draw.winnerTicket,
            executedAt: draw.executedAt,
            proof: draw.proof,
            ticketNumbers,
        };
    },
    async execute(raffleId) {
        const draw = await db_1.prisma.draw.findUnique({ where: { raffleId } });
        if (!draw)
            throw new httpError_1.HttpError(400, "Draw not prepared");
        if (draw.executedAt)
            throw new httpError_1.HttpError(400, "Draw already executed");
        const { value, source, signature, round, randomness, previousSignature } = await random_service_1.randomService.fetch();
        return db_1.prisma.$transaction(async (tx) => {
            const locked = await tx.$queryRaw `
        SELECT id FROM "Raffle" WHERE id = ${raffleId} FOR UPDATE
      `;
            if (locked.length === 0)
                throw new httpError_1.HttpError(404, "ዕጣው አልተገኘም");
            const currentDraw = await tx.draw.findUnique({ where: { raffleId } });
            if (!currentDraw)
                throw new httpError_1.HttpError(400, "Draw not prepared");
            if (currentDraw.executedAt)
                throw new httpError_1.HttpError(400, "Draw already executed");
            const tickets = await tx.ticket.findMany({
                where: { raffleId },
                orderBy: { ticketNumber: "asc" },
            });
            if (tickets.length === 0)
                throw new httpError_1.HttpError(400, "No tickets sold");
            if ((0, hash_1.sha256)(tickets.map((ticket) => ticket.ticketNumber).join("\n")) !== currentDraw.ticketListHash) {
                throw new httpError_1.HttpError(409, "Ticket list changed after draw preparation");
            }
            const winnerIndex = Number(value % BigInt(tickets.length));
            const winner = tickets[winnerIndex];
            await tx.draw.update({
                where: { raffleId },
                data: {
                    randomSeed: value.toString(),
                    randomSource: source,
                    winnerTicket: winner.ticketNumber,
                    executedAt: new Date(),
                    proof: {
                        signature,
                        round,
                        randomness,
                        previousSignature,
                        winnerIndex,
                        totalTickets: tickets.length,
                        ticketListHash: currentDraw.ticketListHash,
                        source,
                    },
                },
            });
            await tx.raffle.update({ where: { id: raffleId }, data: { status: "drawn" } });
            return {
                winner,
                winnerIndex,
                proof: { signature, round, randomness, previousSignature, source },
            };
        }, { isolationLevel: client_1.Prisma.TransactionIsolationLevel.Serializable });
    },
};
