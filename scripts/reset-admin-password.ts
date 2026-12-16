import { emitKeypressEvents } from "node:readline";
import { createInterface } from "node:readline/promises";
import { PrismaClient } from "@prisma/client";
import {
  loadDatabaseUrlFromEnvFile,
  parseResetDatabaseUrl,
  resetAdminPassword,
} from "../src/lib/reset-password";
import { MIN_ADMIN_PASSWORD_LENGTH } from "../src/lib/seed-env";

let pipedIterator: AsyncIterator<string> | null = null;
let pipedInterface: ReturnType<typeof createInterface> | null = null;

async function readPipedLine(label: string): Promise<string> {
  process.stderr.write(label);
  if (!pipedInterface) {
    pipedInterface = createInterface({
      input: process.stdin,
      terminal: false,
    });
    pipedIterator = pipedInterface[Symbol.asyncIterator]();
  }
  const next = await pipedIterator!.next();
  process.stderr.write("\n");
  if (next.done) {
    throw new Error("Input closed before password was provided.");
  }
  return next.value;
}

async function promptHidden(label: string): Promise<string> {
  if (!process.stdin.isTTY) {
    return readPipedLine(label);
  }

  return new Promise((resolve, reject) => {
    const stdin = process.stdin;
    emitKeypressEvents(stdin);
    const wasRaw = stdin.isRaw;
    stdin.setRawMode(true);
    stdin.resume();

    let value = "";
    let escaping = false;
    process.stderr.write(label);

    const cleanup = () => {
      stdin.removeListener("data", onData);
      stdin.setRawMode(Boolean(wasRaw));
      stdin.pause();
    };

    const onData = (chunk: Buffer) => {
      const text = chunk.toString("utf-8");
      for (const ch of text) {
        if (ch === "\u0003") {
          cleanup();
          process.stderr.write("\nCancelled.\n");
          reject(new Error("Password reset cancelled by user."));
          return;
        }
        if (ch === "\u001b") {
          escaping = true;
          continue;
        }
        if (escaping) {
          if (ch >= "@" && ch <= "~") {
            escaping = false;
          }
          continue;
        }
        if (ch === "\r" || ch === "\n" || ch === "\u0004") {
          cleanup();
          process.stderr.write("\n");
          resolve(value);
          return;
        }
        if (ch === "\u0008" || ch === "\u007f") {
          value = value.slice(0, -1);
          continue;
        }
        if (ch >= " " && ch !== "\u007f") {
          value += ch;
        }
      }
    };

    stdin.on("data", onData);
  });
}

async function main() {
  if (process.argv.slice(2).length > 0) {
    console.error(
      "Error: Do not pass passwords or options as command-line arguments. Run 'npm run admin:reset-password' cleanly and enter the password when prompted.",
    );
    process.exit(1);
  }

  loadDatabaseUrlFromEnvFile();
  parseResetDatabaseUrl(process.env);

  console.log(
    `Reset admin password (minimum ${MIN_ADMIN_PASSWORD_LENGTH} characters). Input is hidden.`,
  );

  try {
    const newPassword = await promptHidden("New admin password: ");
    if (newPassword.length < MIN_ADMIN_PASSWORD_LENGTH) {
      console.error(
        `Error: Password must be at least ${MIN_ADMIN_PASSWORD_LENGTH} characters.`,
      );
      process.exit(1);
    }

    const confirmPassword = await promptHidden("Confirm new password: ");
    if (newPassword !== confirmPassword) {
      console.error("Error: Passwords do not match.");
      process.exit(1);
    }

    const prisma = new PrismaClient();
    try {
      const result = await resetAdminPassword({ prisma, newPassword });
      console.log(
        `Admin password updated for ${result.email}. Revoked ${result.revokedSessions} active session(s) and recorded audit log.`,
      );
    } finally {
      await prisma.$disconnect();
    }
  } finally {
    pipedInterface?.close();
  }
}

main().catch((err) => {
  console.error(
    "Reset failed:",
    err instanceof Error ? err.message : String(err),
  );
  process.exit(1);
});
