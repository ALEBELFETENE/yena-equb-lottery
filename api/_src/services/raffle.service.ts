import { Prisma } from "@prisma/client";
import { prisma } from "../config/db";
import { HttpError } from "../utils/httpError";

const ORDER_HOLD_MS = 15 * 60 * 1000;

export const raffleService = {
  /** Admin: create a new raffle (starts as draft) */
  async create(input: {
    title: string;
    description?: string;
    itemType: "car" | "house" | "birr";
    itemDetails: any;       // { photos: [], specs, location, ... }
    ticketPrice: number;
    totalTickets: number;
    salesEndAt: Date;
    drawAt?: Date;
  }) {
    if (input.ticketPrice <= 0) throw new HttpError(400, "Ticket price must be > 0");
    if (input.totalTickets <= 0) throw new HttpError(400, "Total tickets must be > 0");
    if (input.salesEndAt <= new Date()) throw new HttpError(400, "salesEndAt must be future");
    if (input.drawAt && input.drawAt < input.salesEndAt) {
      throw new HttpError(400, "drawAt must not be before salesEndAt");
    }

    return prisma.raffle.create({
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
  async activate(raffleId: string) {
    const now = new Date();
    const result = await prisma.raffle.updateMany({
      where: { id: raffleId, status: "draft", salesEndAt: { gt: now } },
      data: { status: "active" },
    });
    if (result.count === 1) {
      return prisma.raffle.findUniqueOrThrow({ where: { id: raffleId } });
    }

    const raffle = await prisma.raffle.findUnique({ where: { id: raffleId } });
    if (!raffle) throw new HttpError(404, "ዕጣው አልተገኘም");
    if (raffle.status !== "draft") throw new HttpError(400, "Only drafts can be activated");
    throw new HttpError(400, "salesEndAt already passed");
  },

  /** Admin: update a draft or active raffle (limited fields) */
  async update(raffleId: string, patch: Partial<{
    title: string;
    description: string;
    itemDetails: any;
    salesEndAt: Date;
    drawAt: Date | null;
  }>) {
    const raffle = await prisma.raffle.findUnique({ where: { id: raffleId } });
    if (!raffle) throw new HttpError(404, "ዕጣው አልተገኘም");
    if (["drawn", "cancelled"].includes(raffle.status)) {
      throw new HttpError(400, "የተጠናቀቀ ዕጣ ማሻሻል አይቻልም");
    }
    if (patch.salesEndAt && patch.salesEndAt <= new Date()) {
      throw new HttpError(400, "salesEndAt must be future");
    }
    const effectiveSalesEndAt = patch.salesEndAt ?? raffle.salesEndAt;
    const effectiveDrawAt = patch.drawAt === undefined ? raffle.drawAt : patch.drawAt;
    if (effectiveDrawAt && effectiveDrawAt < effectiveSalesEndAt) {
      throw new HttpError(400, "drawAt must not be before salesEndAt");
    }
    // Once active, ticket price and totalTickets are frozen
    return prisma.raffle.update({ where: { id: raffleId }, data: patch });
  },

  /** Public: list raffles awaiting their draw or still accepting entries */
  async listActive() {
    return prisma.raffle.findMany({
      where: { status: { in: ["active", "closed"] } },
      orderBy: { createdAt: "desc" },
    });
  },

  /** Public: completed draws for the customer home-page winners list */
  async listWinners() {
    const recentCutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const raffles = await prisma.raffle.findMany({
      where: {
        status: "drawn",
        draw: { is: { executedAt: { gte: recentCutoff } } },
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        itemType: true,
        draw: { select: { winnerTicket: true, executedAt: true } },
      },
    });
    return raffles
      .filter((raffle) => raffle.draw?.winnerTicket && raffle.draw.executedAt)
      .map((raffle) => ({
        id: raffle.id,
        title: raffle.title,
        itemType: raffle.itemType,
        winnerTicket: raffle.draw!.winnerTicket!,
        executedAt: raffle.draw!.executedAt!,
      }));
  },

  /** Public: get one raffle with live ticket count */
  async getPublic(raffleId: string) {
    const raffle = await prisma.raffle.findUnique({ where: { id: raffleId } });
    if (!raffle || raffle.status === "draft") throw new HttpError(404, "ዕጣው አልተገኘም");

    const sold = await prisma.ticket.count({ where: { raffleId } });
    return { ...raffle, ticketsSold: sold, remaining: raffle.totalTickets - sold };
  },

  /** Admin: cancel raffle (refunds handled separately) */
  async cancel(raffleId: string) {
    return prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM "Raffle" WHERE id = ${raffleId} FOR UPDATE
      `;
      if (locked.length === 0) throw new HttpError(404, "ዕጣው አልተገኘም");

      const raffle = await tx.raffle.findUnique({ where: { id: raffleId } });
      if (!raffle) throw new HttpError(404, "ዕጣው አልተገኘም");
      if (raffle.status === "drawn") throw new HttpError(400, "Cannot cancel a drawn raffle");
      if (raffle.status === "closed") {
        throw new HttpError(400, "Cannot cancel a raffle after draw preparation");
      }
      if (raffle.status === "cancelled") throw new HttpError(400, "ዕጣው አስቀድሞ ተሰርዟል");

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
        throw new HttpError(409, "Cannot cancel a raffle with paid orders; process refunds first");
      }
      if (pendingOrders > 0) {
        throw new HttpError(409, "Resolve pending orders and payment reviews before cancelling the raffle");
      }

      return tx.raffle.update({
        where: { id: raffleId },
        data: { status: "cancelled" },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  },
};
