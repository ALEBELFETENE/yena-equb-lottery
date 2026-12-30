import jwt from "jsonwebtoken";
import request from "supertest";
import { createServer } from "../_src/server";
import { env } from "../_src/config/env";
import { raffleService } from "../_src/services/raffle.service";

describe("Raffle update API", () => {
  afterEach(() => jest.restoreAllMocks());

  it("rejects changes to ticket price, capacity, and status before persistence", async () => {
    const update = jest.spyOn(raffleService, "update");
    const token = jwt.sign({ sub: "admin-id", role: "admin" }, env.JWT_SECRET);

    await request(createServer())
      .patch("/api/raffles/raffle-id")
      .set("Authorization", `Bearer ${token}`)
      .send({ ticketPrice: 1, totalTickets: 100000, status: "active" })
      .expect(400)
      .expect({
        error: "Unsupported raffle fields: ticketPrice, totalTickets, status",
      });

    expect(update).not.toHaveBeenCalled();
  });

  it("rejects an empty update", async () => {
    const update = jest.spyOn(raffleService, "update");
    const token = jwt.sign({ sub: "admin-id", role: "admin" }, env.JWT_SECRET);

    await request(createServer())
      .patch("/api/raffles/raffle-id")
      .set("Authorization", `Bearer ${token}`)
      .send({})
      .expect(400)
      .expect({ error: "At least one field is required" });

    expect(update).not.toHaveBeenCalled();
  });
});
