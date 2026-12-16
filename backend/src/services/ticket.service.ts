import { prisma } from "../config/db";
import { Prisma } from "@prisma/client";
import { HttpError } from "../utils/httpError";

export const ticketService = {
  /**
   * Issues N tickets for an approved payment. Idempotent:
   * if tickets already exist for this order, returns them without re-creating.
   */
  async issueFromPaidOrder(orderId: string, paymentRef?: string | null) {
    return prisma.$transaction(
      async (tx) => {
        const order = await tx.order.findUnique({
          where: { id: orderId },
          include: { tickets: true },
        });
        if (!order) throw new HttpError(404, "Order not found");
        if (order.status === "paid" && order.tickets.length > 0) return order.tickets;
        if (order.status !== "review") throw new HttpError(400, "Order is not awaiting payment review");

        await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM "Raffle" WHERE id = ${order.raffleId} FOR UPDATE
        `;
        const raffle = await tx.raffle.findUnique({ where: { id: order.raffleId } });
        if (!raffle || raffle.status !== "active") throw new HttpError(400, "ዕጣው ከእንግዲህ ክፍያ አይቀበልም");

        const existingReference = paymentRef
          ? await tx.order.findUnique({ where: { paymentRef } })
          : null;
        if (existingReference && existingReference.id !== order.id) {
          throw new HttpError(409, "This reference has already been used");
        }

        const count = await tx.ticket.count({ where: { raffleId: order.raffleId } });
        if (count + order.quantity > raffle.totalTickets) {
          throw new HttpError(409, "Not enough tickets remaining");
        }

        const paymentRecorded = await tx.order.updateMany({
          where: { id: order.id, status: "review" },
          data: { status: "paid", paidAt: new Date(), paymentRef: paymentRef ?? null },
        });
        if (paymentRecorded.count !== 1) {
          throw new HttpError(409, "Order is no longer payable");
        }

        const created = [];
        for (let i = 0; i < order.quantity; i++) {
          const sequence = String(count + i + 1).padStart(6, "0");
          const rafflePrefix = order.raffleId.slice(0, 6).toUpperCase();
          created.push(
            await tx.ticket.create({
              data: {
                orderId: order.id,
                raffleId: order.raffleId,
                userId: order.userId,
                ticketNumber: `R${rafflePrefix}-${sequence}`,
              },
            })
          );
        }

        return created;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 20_000 }
    );
  },
};
