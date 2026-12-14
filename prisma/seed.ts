import { writeFileSync } from "node:fs";
import path from "node:path";
import * as argon2 from "argon2";
import { PrismaClient } from "@prisma/client";
import { buildDefaultSnapshot } from "../src/lib/seed-data";
import { seedPortfolioContent } from "../src/lib/seed-content";

async function main() {
  const prisma = new PrismaClient();
  try {
    const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD;

    if (!adminEmail || !adminPassword) {
      throw new Error(
        "ADMIN_EMAIL and ADMIN_PASSWORD environment variables are required to run seed.",
      );
    }

    const passwordHash = await argon2.hash(adminPassword, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 1,
    });

    await prisma.adminUser.upsert({
      where: { email: adminEmail },
      update: { passwordHash, name: "Kashish Singh", role: "OWNER" },
      create: {
        email: adminEmail,
        passwordHash,
        name: "Kashish Singh",
        role: "OWNER",
      },
    });

    await seedPortfolioContent(prisma);

    const snapshotPath = path.join(process.cwd(), "content", "snapshot.json");
    writeFileSync(
      snapshotPath,
      JSON.stringify(buildDefaultSnapshot(), null, 2) + "\n",
      "utf-8",
    );
    console.log("Seed completed and content/snapshot.json synced.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
