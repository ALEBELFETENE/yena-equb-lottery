import { afterAll, beforeAll, beforeEach } from "@jest/globals";
import { execSync } from "child_process";
import { rm } from "fs/promises";
import { resolve } from "path";
import { prisma } from "../_src/config/db";
import { assertTestDatabaseUrl } from "./test-database";

// Use a separate test DB. Never touches dev data.
beforeAll(() => {
  assertTestDatabaseUrl(process.env.DATABASE_URL);
  execSync("npx prisma db push --skip-generate", {
    env: { ...process.env },
    stdio: "inherit",
  });
});

afterAll(async () => {
  await prisma.$disconnect();
  await rm(resolve(process.env.UPLOAD_DIR ?? resolve(__dirname, "..", ".test-uploads")), {
    recursive: true,
    force: true,
  });
});

beforeEach(async () => {
  // Clean slate per test
  await prisma.ticket.deleteMany();
  await prisma.order.deleteMany();
  await prisma.draw.deleteMany();
  await prisma.raffle.deleteMany();
  await prisma.otp.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.user.deleteMany();
});