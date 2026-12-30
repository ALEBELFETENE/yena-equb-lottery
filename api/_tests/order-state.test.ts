import { afterEach, describe, expect, it, jest } from "@jest/globals";
import jwt from "jsonwebtoken";
import request from "supertest";
import { prisma } from "../_src/config/db";
import { createServer } from "../_src/server";
import { env } from "../_src/config/env";

describe("Order status transitions", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("only fails orders that are still pending", async () => {
    jest.spyOn(prisma.order, "updateMany").mockResolvedValue({ count: 0 });
    jest.spyOn(prisma.order, "findUnique").mockResolvedValue({
      id: "order-id",
      status: "paid",
    } as never);
    const update = jest.spyOn(prisma.order, "update");
    const token = jwt.sign({ sub: "admin-id", role: "admin" }, env.JWT_SECRET);

    await request(createServer())
      .patch("/api/orders/order-id/fail")
      .set("Authorization", `Bearer ${token}`)
      .expect(400)
      .expect({ error: "Cannot fail a paid order" });

    expect(prisma.order.updateMany).toHaveBeenCalledWith({
      where: { id: "order-id", status: { in: ["pending", "review"] } },
      data: { status: "failed" },
    });
    expect(update).not.toHaveBeenCalled();
  });
});
