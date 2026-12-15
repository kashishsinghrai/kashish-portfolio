import { writeFileSync } from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/password";
import { buildDefaultSnapshot } from "../src/lib/seed-data";
import { seedPortfolioContent } from "../src/lib/seed-content";
import { parseSeedEnv } from "../src/lib/seed-env";

async function main() {
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = parseSeedEnv(process.env);
  const prisma = new PrismaClient();
  try {
    const passwordHash = await hashPassword(ADMIN_PASSWORD);

    await prisma.adminUser.upsert({
      where: { email: ADMIN_EMAIL },
      update: { passwordHash, name: "Kashish Singh", role: "OWNER" },
      create: {
        email: ADMIN_EMAIL,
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
  console.error(
    "Seed failed:",
    err instanceof Error ? err.message : String(err),
  );
  process.exit(1);
});
