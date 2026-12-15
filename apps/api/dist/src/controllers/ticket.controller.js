"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ticketController = void 0;
const db_1 = require("../config/db");
const asyncHandler_1 = require("../utils/asyncHandler");
exports.ticketController = {
    my: (0, asyncHandler_1.asyncHandler)(async (req, res) => {
        const user = req.user;
        const tickets = await db_1.prisma.ticket.findMany({
            where: { userId: user.id },
            orderBy: { createdAt: "desc" },
        });
        res.json(tickets);
    }),
};
