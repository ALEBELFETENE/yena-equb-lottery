import { Prisma } from "@prisma/client";
import { prisma } from "../_src/config/db";
import { ticketService } from "../_src/services/ticket.service";

describe("Ticket payment transition", () => {
  afterEach(() => jest.restoreAllMocks());

  it("does not issue tickets if the order stopped being pending", async () => {
    const ticketCreate = jest.fn();
    const tx = {
      order: {
        findUnique: jest.fn().mockResolvedValue({
          id: "order-id",
          raffleId: "raffle-id",
          quantity: 1,
          userId: "user-id",
          status: "review",
          createdAt: new Date(),
          tickets: [],
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      raffle: { findUnique: jest.fn().mockResolvedValue({
        id: "raffle-id",
        status: "active",
        salesEndAt: new Date(Date.now() + 60_000),
        totalTickets: 10,
      }) },
      ticket: {
        count: jest.fn().mockResolvedValue(0),
        create: ticketCreate,
      },
      $queryRaw: jest.fn().mockResolvedValue([{ id: "raffle-id" }]),
    };
    jest.spyOn(prisma, "$transaction").mockImplementation(
      ((callback: (client: Prisma.TransactionClient) => Promise<unknown>) =>
        callback(tx as unknown as Prisma.TransactionClient)) as never
    );

    await expect(ticketService.issueFromPaidOrder("order-id", "PAYMENT-REF"))
      .rejects.toMatchObject({ status: 409, message: "Order is no longer payable" });
    expect(tx.order.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: "order-id", status: "review" },
      data: expect.objectContaining({ status: "paid", paymentRef: "PAYMENT-REF" }),
    }));
    expect(ticketCreate).not.toHaveBeenCalled();
  });
});
