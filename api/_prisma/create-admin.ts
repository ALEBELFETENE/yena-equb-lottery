import { PrismaClient } from "@prisma/client";
import { createInterface } from "node:readline";
import { getAdminSeedConfig } from "../_src/utils/admin-seed-config";
import { hashPassword } from "../_src/utils/password";

const prisma = new PrismaClient();

function ask(question: string): Promise<string> {
  const readline = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    readline.question(question, (answer) => {
      readline.close();
      resolve(answer.trim());
    });
  });
}

function askHidden(question: string): Promise<string> {
  const stdin = process.stdin;
  if (!stdin.isTTY) {
    throw new Error("Run admin:create from an interactive terminal so the password stays private.");
  }

  return new Promise((resolve, reject) => {
    let value = "";
    process.stdout.write(question);
    stdin.setRawMode(true);
    stdin.resume();

    const cleanup = () => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.removeListener("data", onData);
      process.stdout.write("\n");
    };

    const onData = (chunk: Buffer | string) => {
      for (const character of chunk.toString("utf8")) {
        if (character === "\u0003") {
          cleanup();
          reject(new Error("Admin setup cancelled."));
          return;
        }
        if (character === "\r" || character === "\n") {
          cleanup();
          resolve(value);
          return;
        }
        if (character === "\u007f" || character === "\b") {
          value = value.slice(0, -1);
        } else if (character >= " ") {
          value += character;
        }
      }
    };

    stdin.on("data", onData);
  });
}

async function main() {
  const phone = await ask("Admin phone (+2519XXXXXXXX): ");
  const password = await askHidden("Admin password (12+ characters; input hidden): ");
  const confirmation = await askHidden("Confirm password: ");
  if (password !== confirmation) {
    throw new Error("Passwords do not match.");
  }

  const credentials = getAdminSeedConfig({
    ADMIN_PHONE: phone,
    ADMIN_PASSWORD: password,
  });
  const passwordHash = hashPassword(credentials.password);

  await prisma.$transaction(async (transaction) => {
    await transaction.$queryRaw`SELECT pg_advisory_xact_lock(80304102, 1)::text AS locked`;

    const existingAdmin = await transaction.user.findFirst({
      where: { role: "admin" },
      select: { id: true },
    });
    if (existingAdmin) {
      throw new Error("An admin account already exists. This command only creates the first admin.");
    }

    const existingUser = await transaction.user.findUnique({
      where: { phone: credentials.phone },
      select: { id: true },
    });
    if (existingUser) {
      throw new Error("That phone number already belongs to a user. Choose another number.");
    }

    await transaction.user.create({
      data: {
        phone: credentials.phone,
        role: "admin",
        isVerified: true,
        passwordHash,
        fullName: "Admin",
      },
    });
  });

  console.log(`Admin account created for ${credentials.phone}.`);
  console.log("Sign in at http://localhost:3000/admin/login.");
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
