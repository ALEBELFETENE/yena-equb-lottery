"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.orderController = void 0;
const promises_1 = require("fs/promises");
const path_1 = require("path");
const client_1 = require("@prisma/client");
const db_1 = require("../config/db");
const asyncHandler_1 = require("../utils/asyncHandler");
const httpError_1 = require("../utils/httpError");
const ticket_service_1 = require("../services/ticket.service");
const env_1 = require("../config/env");
const ORDER_HOLD_MS = 15 * 60 * 1000;
exports.orderController = {
    create: (0, asyncHandler_1.asyncHandler)(async (req, res) => {
        const userId = req.user.id;
        const { raffleId, quantity } = req.body;
        if (typeof raffleId !== "string" || !raffleId) {
            throw new httpError_1.HttpError(400, "raffleId is required");
        }
        if (!Number.isInteger(quantity) || quantity < 1) {
            throw new httpError_1.HttpError(400, "quantity must be a positive integer");
        }
        const order = await db_1.prisma.$transaction(async (tx) => {
            const locked = await tx.$queryRaw `
        SELECT id FROM "Raffle" WHERE id = ${raffleId} FOR UPDATE
      `;
            if (locked.length === 0)
                throw new httpError_1.HttpError(400, "ዕጣው አይገኝም");
            const raffle = await tx.raffle.findUnique({ where: { id: raffleId } });
            if (!raffle || raffle.status !== "active" || raffle.salesEndAt <= new Date()) {
                throw new httpError_1.HttpError(400, "ዕጣው አይገኝም");
            }
            const cutoff = new Date(Date.now() - ORDER_HOLD_MS);
            const [sold, pending] = await Promise.all([
                tx.ticket.count({ where: { raffleId } }),
                tx.order.aggregate({
                    where: {
                        raffleId,
                        OR: [
                            { status: "pending", createdAt: { gte: cutoff } },
                            { status: "review" },
                        ],
                    },
                    _sum: { quantity: true },
                }),
            ]);
            if (sold + (pending._sum.quantity ?? 0) + quantity > raffle.totalTickets) {
                throw new httpError_1.HttpError(400, "Not enough tickets remaining");
            }
            return tx.order.create({
                data: {
                    userId,
                    raffleId,
                    quantity,
                    amount: raffle.ticketPrice.mul(new client_1.Prisma.Decimal(quantity)),
                    status: "pending",
                },
            });
        }, { isolationLevel: client_1.Prisma.TransactionIsolationLevel.Serializable });
        res.json(order);
    }),
    getMine: (0, asyncHandler_1.asyncHandler)(async (req, res) => {
        const userId = req.user.id;
        const order = await db_1.prisma.order.findFirst({
            where: { id: req.params.id, userId },
            select: {
                id: true,
                raffleId: true,
                quantity: true,
                amount: true,
                status: true,
                paymentMethod: true,
                createdAt: true,
                raffle: { select: { title: true } },
            },
        });
        if (!order)
            throw new httpError_1.HttpError(404, "Order not found");
        res.json(order);
    }),
    adminList: (0, asyncHandler_1.asyncHandler)(async (req, res) => {
        const { raffleId, status } = req.query;
        const orders = await db_1.prisma.order.findMany({
            where: {
                ...(raffleId && { raffleId }),
                ...(status && { status }),
            },
            orderBy: { createdAt: "desc" },
            include: {
                user: { select: { phone: true, fullName: true } },
                raffle: { select: { title: true, itemType: true, status: true, salesEndAt: true } },
                tickets: { select: { ticketNumber: true } },
            },
            take: 200,
        });
        res.json(orders.map(({ proofUrl, ...order }) => ({
            ...order,
            proofAvailable: Boolean(proofUrl),
        })));
    }),
    stats: (0, asyncHandler_1.asyncHandler)(async (_req, res) => {
        const [total, paid, pending, review, failed, revenue] = await Promise.all([
            db_1.prisma.order.count(),
            db_1.prisma.order.count({ where: { status: "paid" } }),
            db_1.prisma.order.count({ where: { status: "pending" } }),
            db_1.prisma.order.count({ where: { status: "review" } }),
            db_1.prisma.order.count({ where: { status: "failed" } }),
            db_1.prisma.order.aggregate({
                where: { status: "paid" },
                _sum: { amount: true },
            }),
        ]);
        res.json({
            total,
            paid,
            pending,
            review,
            failed,
            totalRevenue: revenue._sum.amount ?? 0,
        });
    }),
    markFailed: (0, asyncHandler_1.asyncHandler)(async (req, res) => {
        const result = await db_1.prisma.order.updateMany({
            where: { id: req.params.id, status: { in: ["pending", "review"] } },
            data: { status: "failed" },
        });
        if (result.count === 1) {
            res.json(await db_1.prisma.order.findUniqueOrThrow({ where: { id: req.params.id } }));
            return;
        }
        const order = await db_1.prisma.order.findUnique({ where: { id: req.params.id } });
        if (!order)
            throw new httpError_1.HttpError(404, "Order not found");
        if (order.status === "paid")
            throw new httpError_1.HttpError(400, "Cannot fail a paid order");
        throw new httpError_1.HttpError(400, `Cannot fail an order with status "${order.status}"`);
    }),
    approvePayment: (0, asyncHandler_1.asyncHandler)(async (req, res) => {
        const order = await db_1.prisma.order.findUnique({
            where: { id: req.params.id },
            select: { id: true, status: true, submittedReference: true },
        });
        if (!order)
            throw new httpError_1.HttpError(404, "Order not found");
        if (order.status !== "review" && order.status !== "paid") {
            throw new httpError_1.HttpError(400, "Order is not awaiting payment review");
        }
        try {
            const tickets = await ticket_service_1.ticketService.issueFromPaidOrder(order.id, order.submittedReference?.trim() || null);
            res.json({ success: true, tickets });
        }
        catch (error) {
            if (error instanceof client_1.Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
                throw new httpError_1.HttpError(409, "This transaction reference has already been used");
            }
            throw error;
        }
    }),
    getPaymentProof: (0, asyncHandler_1.asyncHandler)(async (req, res) => {
        const order = await db_1.prisma.order.findUnique({
            where: { id: req.params.id },
            select: { proofUrl: true },
        });
        if (!order?.proofUrl)
            throw new httpError_1.HttpError(404, "Payment proof not found");
        const filename = (0, path_1.basename)(order.proofUrl);
        if (filename !== order.proofUrl)
            throw new httpError_1.HttpError(404, "Payment proof not found");
        const mimeType = {
            ".jpg": "image/jpeg",
            ".png": "image/png",
            ".webp": "image/webp",
        }[(0, path_1.extname)(filename)];
        if (!mimeType)
            throw new httpError_1.HttpError(404, "Payment proof not found");
        try {
            const image = await (0, promises_1.readFile)((0, path_1.resolve)(env_1.env.UPLOAD_DIR, filename));
            res.setHeader("Cache-Control", "private, no-store");
            res.type(mimeType).send(image);
        }
        catch (error) {
            if (error instanceof Error && "code" in error && error.code === "ENOENT") {
                throw new httpError_1.HttpError(404, "Payment proof file not found");
            }
            throw error;
        }
    }),
};
