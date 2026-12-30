import { afterEach, expect, it, jest } from "@jest/globals";
import { prisma } from "../_src/config/db";
import { raffleService } from "../_src/services/raffle.service";

afterEach(() => {
  jest.restoreAllMocks();
});

it("preserves structured prize details when creating a raffle", async () => {
  const itemDetails = {
    specs: "Test prize",
    location: "Addis Ababa",
    photos: ["/prize-images/prize.png"],
  };
  const created = {
    id: "raffle-id",
    itemDetails,
  };
  const create = jest.spyOn(prisma.raffle, "create").mockResolvedValue(created as never);

  await raffleService.create({
    title: "JSON field test",
    itemType: "car",
    itemDetails,
    ticketPrice: 100,
    totalTickets: 10,
    salesEndAt: new Date(Date.now() + 60_000),
  });

  expect(create).toHaveBeenCalledWith(expect.objectContaining({
    data: expect.objectContaining({ itemDetails }),
  }));
});
