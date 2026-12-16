import { prisma } from "../config/db";

/**
 * Generates a unique, sequential ticket number per raffle.
 * Format: R<short-raffle>-000001
 * Uses a serializable transaction to prevent duplicates under concurrency.
 */
export async function generateTicketNumber(raffleId: string): Promise<string> {
  return prisma.$transaction(async (tx) => {
    const count = await tx.ticket.count({ where: { raffleId } });
    const seq = String(count + 1).padStart(6, "0");
    const short = raffleId.slice(0, 6).toUpperCase();
    return `R${short}-${seq}`;
  }, { isolationLevel: "Serializable" });
}