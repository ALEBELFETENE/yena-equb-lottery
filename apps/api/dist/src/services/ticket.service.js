"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ticketService = void 0;
const db_1 = require("../config/db");
const client_1 = require("@prisma/client");
const httpError_1 = require("../utils/httpError");
exports.ticketService = {
    /**
     * Issues N tickets for an approved payment. Idempotent:
     * if tickets already exist for this order, returns them without re-creating.
     */
    async issueFromPaidOrder(orderId, paymentRef) {
        return db_1.prisma.$transaction(async (tx) => {
            const order = await tx.order.findUnique({
                where: { id: orderId },
                include: { tickets: true },
            });
            if (!order)
                throw new httpError_1.HttpError(404, "Order not found");
            if (order.status === "paid" && order.tickets.length > 0)
                return order.tickets;
            if (order.status !== "review")
                throw new httpError_1.HttpError(400, "Order is not awaiting payment review");
            await tx.$queryRaw `
          SELECT id FROM "Raffle" WHERE id = ${order.raffleId} FOR UPDATE
        `;
            const raffle = await tx.raffle.findUnique({ where: { id: order.raffleId } });
            if (!raffle || raffle.status !== "active")
                throw new httpError_1.HttpError(400, "ዕጣው ከእንግዲህ ክፍያ አይቀበልም");
            const existingReference = paymentRef
                ? await tx.order.findUnique({ where: { paymentRef } })
                : null;
            if (existingReference && existingReference.id !== order.id) {
                throw new httpError_1.HttpError(409, "This reference has already been used");
            }
            const count = await tx.ticket.count({ where: { raffleId: order.raffleId } });
            if (count + order.quantity > raffle.totalTickets) {
                throw new httpError_1.HttpError(409, "Not enough tickets remaining");
            }
            const paymentRecorded = await tx.order.updateMany({
                where: { id: order.id, status: "review" },
                data: { status: "paid", paidAt: new Date(), paymentRef: paymentRef ?? null },
            });
            if (paymentRecorded.count !== 1) {
                throw new httpError_1.HttpError(409, "Order is no longer payable");
            }
            const created = [];
            for (let i = 0; i < order.quantity; i++) {
                const sequence = String(count + i + 1).padStart(6, "0");
                const rafflePrefix = order.raffleId.slice(0, 6).toUpperCase();
                created.push(await tx.ticket.create({
                    data: {
                        orderId: order.id,
                        raffleId: order.raffleId,
                        userId: order.userId,
                        ticketNumber: `R${rafflePrefix}-${sequence}`,
                    },
                }));
            }
            return created;
        }, { isolationLevel: client_1.Prisma.TransactionIsolationLevel.Serializable, timeout: 20_000 });
    },
};
