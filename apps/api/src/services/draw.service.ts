import { Prisma } from "@prisma/client";
import { prisma } from "../config/db";
import { sha256 } from "../utils/hash";
import { HttpError } from "../utils/httpError";
import { randomService } from "./random.service";

const ORDER_HOLD_MS = 15 * 60 * 1000;

export const drawService = {
  async prepare(raffleId: string) {
    return prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM "Raffle" WHERE id = ${raffleId} FOR UPDATE
      `;
      if (locked.length === 0) throw new HttpError(404, "ዕጣው አልተገኘም");

      const raffle = await tx.raffle.findUnique({ where: { id: raffleId } });
      if (!raffle || raffle.status !== "active") throw new HttpError(400, "ዕጣው ንቁ አይደለም");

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
        throw new HttpError(409, "Resolve pending orders and payment reviews before preparing the draw");
      }

      const tickets = await tx.ticket.findMany({
        where: { raffleId },
        orderBy: { ticketNumber: "asc" },
        select: { ticketNumber: true },
      });
      if (tickets.length === 0) throw new HttpError(400, "No tickets sold");

      const ticketListHash = sha256(tickets.map((ticket) => ticket.ticketNumber).join("\n"));
      await tx.raffle.update({ where: { id: raffleId }, data: { status: "closed" } });
      return tx.draw.create({ data: { raffleId, ticketListHash } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  },

  async getProof(raffleId: string) {
    const draw = await prisma.draw.findUnique({ where: { raffleId } });
    if (!draw) throw new HttpError(404, "ለዚህ ዕጣ የድልድል ውጤት የለም");
    return draw;
  },

  async getPublicProof(raffleId: string) {
    const draw = await prisma.draw.findUnique({
      where: { raffleId },
      include: { raffle: { select: { title: true, itemType: true } } },
    });
    if (!draw) throw new HttpError(404, "ለዚህ ዕጣ የድልድል ውጤት የለም");
    if (!draw.executedAt) throw new HttpError(400, "Draw not yet executed");

    const tickets = await prisma.ticket.findMany({
      where: { raffleId },
      orderBy: { ticketNumber: "asc" },
      select: { ticketNumber: true },
    });
    const ticketNumbers = tickets.map((ticket) => ticket.ticketNumber);
    if (sha256(ticketNumbers.join("\n")) !== draw.ticketListHash) {
      throw new HttpError(500, "Draw ticket list does not match its published hash");
    }

    return {
      raffleId,
      raffleTitle: draw.raffle.title,
      itemType: draw.raffle.itemType,
      ticketListHash: draw.ticketListHash,
      randomSeed: draw.randomSeed,
      randomSource: draw.randomSource,
      winnerTicket: draw.winnerTicket,
      executedAt: draw.executedAt,
      proof: draw.proof,
      ticketNumbers,
    };
  },

  async execute(raffleId: string) {
    const draw = await prisma.draw.findUnique({ where: { raffleId } });
    if (!draw) throw new HttpError(400, "Draw not prepared");
    if (draw.executedAt) throw new HttpError(400, "Draw already executed");

    const { value, source, signature, round, randomness, previousSignature } =
      await randomService.fetch();
    return prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM "Raffle" WHERE id = ${raffleId} FOR UPDATE
      `;
      if (locked.length === 0) throw new HttpError(404, "ዕጣው አልተገኘም");

      const currentDraw = await tx.draw.findUnique({ where: { raffleId } });
      if (!currentDraw) throw new HttpError(400, "Draw not prepared");
      if (currentDraw.executedAt) throw new HttpError(400, "Draw already executed");

      const tickets = await tx.ticket.findMany({
        where: { raffleId },
        orderBy: { ticketNumber: "asc" },
      });
      if (tickets.length === 0) throw new HttpError(400, "No tickets sold");
      if (sha256(tickets.map((ticket) => ticket.ticketNumber).join("\n")) !== currentDraw.ticketListHash) {
        throw new HttpError(409, "Ticket list changed after draw preparation");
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
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  },
};
