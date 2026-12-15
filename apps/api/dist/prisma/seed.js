"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const admin_seed_config_1 = require("../src/utils/admin-seed-config");
const password_1 = require("../src/utils/password");
const prisma = new client_1.PrismaClient();
async function main() {
    const { phone, password } = (0, admin_seed_config_1.getAdminSeedConfig)(process.env);
    const passwordHash = (0, password_1.hashPassword)(password);
    await prisma.user.upsert({
        where: { phone },
        create: { phone, role: "admin", isVerified: true, passwordHash, fullName: "Admin" },
        update: { role: "admin", passwordHash },
    });
    console.log(`Admin seeded: ${phone}`);
    // Optional: seed a demo raffle (draft — activate via API)
    const existing = await prisma.raffle.findFirst({ where: { title: "Demo Car Raffle" } });
    if (!existing) {
        await prisma.raffle.create({
            data: {
                title: "Demo Car Raffle",
                description: "Toyota Corolla 2020 — win it for 500 ETB a ticket",
                itemType: "car",
                itemDetails: { photos: [], specs: "Toyota Corolla 2020, 45,000 km", location: "Addis Ababa" },
                ticketPrice: 500,
                totalTickets: 2000,
                salesEndAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
                status: "draft",
            },
        });
        console.log("✅ Demo raffle seeded (status: draft)");
    }
}
main()
    .catch((e) => { console.error(e); process.exit(1); })
    .finally(() => prisma.$disconnect());
