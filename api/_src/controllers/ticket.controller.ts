import { Request, Response } from "express";
import { prisma } from "../config/db";
import { asyncHandler } from "../utils/asyncHandler";

export const ticketController = {
  my: asyncHandler(async (req: Request, res: Response) => {
    const user = (req as any).user;
    const tickets = await prisma.ticket.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
    });
    res.json(tickets);
  }),
};