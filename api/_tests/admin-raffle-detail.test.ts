import { afterEach, describe, expect, it, jest } from "@jest/globals";
import jwt from "jsonwebtoken";
import request from "supertest";
import { prisma } from "../_src/config/db";
import { env } from "../_src/config/env";
import { createServer } from "../_src/server";

describe("Admin raffle details", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("allows an admin to read a draft raffle", async () => {
    const draft = { id: "draft-id", status: "draft", title: "Not published" };
    const findUnique = jest.spyOn(prisma.raffle, "findUnique").mockResolvedValue(draft as never);
    const token = jwt.sign({ sub: "admin-id", role: "admin" }, env.JWT_SECRET);

    await request(createServer())
      .get("/api/raffles/admin/draft-id")
      .set("Authorization", `Bearer ${token}`)
      .expect(200)
      .expect(draft);

    expect(findUnique).toHaveBeenCalledWith({ where: { id: "draft-id" } });
  });

  it("does not expose admin raffle details without an admin token", async () => {
    const findUnique = jest.spyOn(prisma.raffle, "findUnique");

    await request(createServer()).get("/api/raffles/admin/draft-id").expect(401);

    expect(findUnique).not.toHaveBeenCalled();
  });
});
