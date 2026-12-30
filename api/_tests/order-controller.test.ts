import { afterEach, describe, expect, it, jest } from "@jest/globals";
import type { NextFunction, Request, Response } from "express";
import { prisma } from "../_src/config/db";
import { orderController } from "../_src/controllers/order.controller";

describe("Buyer order details", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("returns order details only when the authenticated user owns the order", async () => {
    const order = {
      id: "order-id",
      raffleId: "raffle-id",
      quantity: 2,
      amount: "1000",
      status: "pending",
      createdAt: new Date(),
      raffle: { title: "Demo raffle" },
    };
    const findFirst = jest.spyOn(prisma.order, "findFirst").mockResolvedValue(order as never);
    const response = { json: jest.fn() } as unknown as Response;
    const next = jest.fn() as NextFunction;
    const request = {
      params: { id: order.id },
      user: { id: "buyer-id" },
    } as unknown as Request;

    await orderController.getMine(request, response, next);

    expect(findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: order.id, userId: "buyer-id" },
    }));
    expect(response.json).toHaveBeenCalledWith(order);
    expect(next).not.toHaveBeenCalled();
  });

  it("returns not found when the order does not belong to the authenticated user", async () => {
    jest.spyOn(prisma.order, "findFirst").mockResolvedValue(null);
    const response = { json: jest.fn() } as unknown as Response;
    const next = jest.fn() as NextFunction;
    const request = {
      params: { id: "another-buyers-order" },
      user: { id: "buyer-id" },
    } as unknown as Request;

    await orderController.getMine(request, response, next);

    expect(response.json).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(expect.objectContaining({
      status: 404,
      message: "Order not found",
    }));
  });
});
