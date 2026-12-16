import { Request, Response } from "express";
import { readFile } from "fs/promises";
import { basename, extname, resolve } from "path";
import { Prisma } from "@prisma/client";
import { prisma } from "../config/db";
import { asyncHandler } from "../utils/asyncHandler";
import { HttpError } from "../utils/httpError";
import { ticketService } from "../services/ticket.service";
import { env } from "../config/env";
import { storageService } from "../services/storage.service";

const ORDER_HOLD_MS = 15 * 60 * 1000;

export const orderController = {
  create: asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).user.id as string;
    const { raffleId, quantity } = req.body;
    if (typeof raffleId !== "string" || !raffleId) {
      throw new HttpError(400, "raffleId is required");
    }
    if (!Number.isInteger(quantity) || quantity < 1) {
      throw new HttpError(400, "quantity must be a positive integer");
    }

    const order = await prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM "Raffle" WHERE id = ${raffleId} FOR UPDATE
      `;
      if (locked.length === 0) throw new HttpError(400, "ዕጣው አይገኝም");

      const raffle = await tx.raffle.findUnique({ where: { id: raffleId } });
      if (!raffle || raffle.status !== "active" || raffle.salesEndAt <= new Date()) {
        throw new HttpError(400, "ዕጣው አይገኝም");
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
        throw new HttpError(400, "Not enough tickets remaining");
      }

      return tx.order.create({
        data: {
          userId,
          raffleId,
          quantity,
          amount: raffle.ticketPrice.mul(new Prisma.Decimal(quantity)),
          status: "pending",
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    res.json(order);
  }),

  getMine: asyncHandler(async (req: Request, res: Response) => {
    const userId = (req as any).user.id as string;
    const order = await prisma.order.findFirst({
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
    if (!order) throw new HttpError(404, "Order not found");
    res.json(order);
  }),

  adminList: asyncHandler(async (req: Request, res: Response) => {
    const { raffleId, status } = req.query as { raffleId?: string; status?: string };
    const orders = await prisma.order.findMany({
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

  stats: asyncHandler(async (_req: Request, res: Response) => {
    const [total, paid, pending, review, failed, revenue] = await Promise.all([
      prisma.order.count(),
      prisma.order.count({ where: { status: "paid" } }),
      prisma.order.count({ where: { status: "pending" } }),
      prisma.order.count({ where: { status: "review" } }),
      prisma.order.count({ where: { status: "failed" } }),
      prisma.order.aggregate({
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

  markFailed: asyncHandler(async (req: Request, res: Response) => {
    const result = await prisma.order.updateMany({
      where: { id: req.params.id, status: { in: ["pending", "review"] } },
      data: { status: "failed" },
    });
    if (result.count === 1) {
      res.json(await prisma.order.findUniqueOrThrow({ where: { id: req.params.id } }));
      return;
    }

    const order = await prisma.order.findUnique({ where: { id: req.params.id } });
    if (!order) throw new HttpError(404, "Order not found");
    if (order.status === "paid") throw new HttpError(400, "Cannot fail a paid order");
    throw new HttpError(400, `Cannot fail an order with status "${order.status}"`);
  }),

  approvePayment: asyncHandler(async (req: Request, res: Response) => {
    const order = await prisma.order.findUnique({
      where: { id: req.params.id },
      select: { id: true, status: true, submittedReference: true },
    });
    if (!order) throw new HttpError(404, "Order not found");
    if (order.status !== "review" && order.status !== "paid") {
      throw new HttpError(400, "Order is not awaiting payment review");
    }

    try {
      const tickets = await ticketService.issueFromPaidOrder(
        order.id,
        order.submittedReference?.trim() || null
      );
      res.json({ success: true, tickets });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new HttpError(409, "This transaction reference has already been used");
      }
      throw error;
    }
  }),

  getPaymentProof: asyncHandler(async (req: Request, res: Response) => {
    const order = await prisma.order.findUnique({
      where: { id: req.params.id },
      select: { proofUrl: true },
    });
    if (!order?.proofUrl) throw new HttpError(404, "Payment proof not found");

    const filename = basename(order.proofUrl);
    if (filename !== order.proofUrl) throw new HttpError(404, "Payment proof not found");
    const mimeType = {
      ".jpg": "image/jpeg",
      ".png": "image/png",
      ".webp": "image/webp",
    }[extname(filename)];
    if (!mimeType) throw new HttpError(404, "Payment proof not found");

    try {
      const image = storageService.isConfigured()
        ? await storageService.download(env.SUPABASE_PAYMENT_BUCKET, filename)
        : await readFile(resolve(env.UPLOAD_DIR, filename));
      res.setHeader("Cache-Control", "private, no-store");
      res.type(mimeType).send(image);
    } catch (error) {
      if (error instanceof Error && "code" in error && error.code === "ENOENT") {
        throw new HttpError(404, "Payment proof file not found");
      }
      throw error;
    }
  }),
};
