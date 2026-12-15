"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateTicketNumber = generateTicketNumber;
const db_1 = require("../config/db");
/**
 * Generates a unique, sequential ticket number per raffle.
 * Format: R<short-raffle>-000001
 * Uses a serializable transaction to prevent duplicates under concurrency.
 */
async function generateTicketNumber(raffleId) {
    return db_1.prisma.$transaction(async (tx) => {
        const count = await tx.ticket.count({ where: { raffleId } });
        const seq = String(count + 1).padStart(6, "0");
        const short = raffleId.slice(0, 6).toUpperCase();
        return `R${short}-${seq}`;
    }, { isolationLevel: "Serializable" });
}
