"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const node_readline_1 = require("node:readline");
const admin_seed_config_1 = require("../src/utils/admin-seed-config");
const password_1 = require("../src/utils/password");
const prisma = new client_1.PrismaClient();
function ask(question) {
    const readline = (0, node_readline_1.createInterface)({ input: process.stdin, output: process.stdout });
    return new Promise((resolve) => {
        readline.question(question, (answer) => {
            readline.close();
            resolve(answer.trim());
        });
    });
}
function askHidden(question) {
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
        const onData = (chunk) => {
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
                }
                else if (character >= " ") {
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
    const credentials = (0, admin_seed_config_1.getAdminSeedConfig)({
        ADMIN_PHONE: phone,
        ADMIN_PASSWORD: password,
    });
    const passwordHash = (0, password_1.hashPassword)(credentials.password);
    await prisma.$transaction(async (transaction) => {
        await transaction.$queryRaw `SELECT pg_advisory_xact_lock(80304102, 1)::text AS locked`;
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
    console.log("Sign in at http://localhost:3001/login.");
}
main()
    .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
})
    .finally(async () => {
    await prisma.$disconnect();
});
