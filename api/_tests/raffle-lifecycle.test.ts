import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { Prisma } from "@prisma/client";
import { prisma } from "../_src/config/db";
import { raffleService } from "../_src/services/raffle.service";

const resolvedMock = <T>(value: T) =>
  jest.fn<() => Promise<T>>().mockResolvedValue(value);

describe("Raffle lifecycle transitions", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("activates only a draft whose sales window is still open", async () => {
    const updatedRaffle = { id: "raffle-id", status: "active" };
    const updateMany = jest.spyOn(prisma.raffle, "updateMany").mockResolvedValue({ count: 1 });
    const findUniqueOrThrow = jest
      .spyOn(prisma.raffle, "findUniqueOrThrow")
      .mockResolvedValue(updatedRaffle as never);

    await expect(raffleService.activate("raffle-id")).resolves.toEqual(updatedRaffle);

    expect(updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        id: "raffle-id",
        status: "draft",
        salesEndAt: { gt: expect.any(Date) },
      }),
      data: { status: "active" },
    }));
    expect(findUniqueOrThrow).toHaveBeenCalledWith({ where: { id: "raffle-id" } });
  });

  it("does not allow cancellation after draw preparation", async () => {
    const tx = {
      $queryRaw: resolvedMock([{ id: "raffle-id" }]),
      raffle: { findUnique: resolvedMock({ id: "raffle-id", status: "closed" }) },
      order: { updateMany: jest.fn(), count: jest.fn() },
    };
    jest.spyOn(prisma, "$transaction").mockImplementation(
      ((callback: (client: Prisma.TransactionClient) => Promise<unknown>) =>
        callback(tx as unknown as Prisma.TransactionClient)) as never
    );

    await expect(raffleService.cancel("raffle-id")).rejects.toMatchObject({
      status: 400,
      message: "Cannot cancel a raffle after draw preparation",
    });
    expect(tx.order.count).not.toHaveBeenCalled();
  });

  it("does not cancel while a paid order still needs refund handling", async () => {
    const tx = {
      $queryRaw: resolvedMock([{ id: "raffle-id" }]),
      raffle: {
        findUnique: resolvedMock({ id: "raffle-id", status: "active" }),
        update: jest.fn(),
      },
      order: {
        updateMany: resolvedMock({ count: 0 }),
        count: jest.fn<() => Promise<number>>().mockResolvedValueOnce(1).mockResolvedValueOnce(0),
      },
    };
    const update = tx.raffle.update;
    jest.spyOn(prisma, "$transaction").mockImplementation(
      ((callback: (client: Prisma.TransactionClient) => Promise<unknown>) =>
        callback(tx as unknown as Prisma.TransactionClient)) as never
    );

    await expect(raffleService.cancel("raffle-id")).rejects.toMatchObject({
      status: 409,
      message: "Cannot cancel a raffle with paid orders; process refunds first",
    });
    expect(update).not.toHaveBeenCalled();
  });

  it("expires old pending orders and cancels when no current orders remain", async () => {
    const cancelled = { id: "raffle-id", status: "cancelled" };
    const tx = {
      $queryRaw: resolvedMock([{ id: "raffle-id" }]),
      raffle: {
        findUnique: resolvedMock({ id: "raffle-id", status: "active" }),
        update: resolvedMock(cancelled),
      },
      order: {
        updateMany: resolvedMock({ count: 1 }),
        count: resolvedMock(0),
      },
    };
    jest.spyOn(prisma, "$transaction").mockImplementation(
      ((callback: (client: Prisma.TransactionClient) => Promise<unknown>) =>
        callback(tx as unknown as Prisma.TransactionClient)) as never
    );

    await expect(raffleService.cancel("raffle-id")).resolves.toEqual(cancelled);
    expect(tx.order.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ raffleId: "raffle-id", status: "pending" }),
      data: { status: "expired" },
    }));
    expect(tx.raffle.update).toHaveBeenCalledWith({
      where: { id: "raffle-id" },
      data: { status: "cancelled" },
    });
  });

  it("rejects moving sales end past the existing draw date", async () => {
    const salesEndAt = new Date(Date.now() + 60_000);
    const drawAt = new Date(Date.now() + 120_000);
    jest.spyOn(prisma.raffle, "findUnique").mockResolvedValue({
      id: "raffle-id",
      status: "active",
      salesEndAt,
      drawAt,
    } as never);
    const update = jest.spyOn(prisma.raffle, "update");

    await expect(raffleService.update("raffle-id", {
      salesEndAt: new Date(Date.now() + 180_000),
    })).rejects.toMatchObject({
      status: 400,
      message: "drawAt must not be before salesEndAt",
    });
    expect(update).not.toHaveBeenCalled();
  });

  it("allows an admin to explicitly clear a scheduled draw date", async () => {
    const raffle = {
      id: "raffle-id",
      status: "draft",
      salesEndAt: new Date(Date.now() + 60_000),
      drawAt: new Date(Date.now() + 120_000),
    };
    jest.spyOn(prisma.raffle, "findUnique").mockResolvedValue(raffle as never);
    jest.spyOn(prisma.raffle, "update").mockResolvedValue({
      ...raffle,
      drawAt: null,
    } as never);

    await expect(raffleService.update("raffle-id", { drawAt: null }))
      .resolves.toMatchObject({ drawAt: null });
  });
});
