export const dynamic = "force-dynamic";

import { z } from "zod";
import { prisma } from "@/lib/db";
import { verifyPassword, signSessionToken } from "@/lib/auth";
import { setSessionCookie } from "@/lib/session";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export async function POST(req: Request) {
  try {
    const rawBody: unknown = await req.json().catch(() => null);
    const parsed = loginSchema.safeParse(rawBody);

    if (!parsed.success) {
      return Response.json(
        { error: "Valid email and password are required." },
        { status: 400 },
      );
    }

    const email = parsed.data.email.toLowerCase();
    const user = await prisma.adminUser.findUnique({ where: { email } });

    if (!user) {
      return Response.json({ error: "Invalid credentials." }, { status: 401 });
    }

    const isValid = await verifyPassword(user.passwordHash, parsed.data.password);
    if (!isValid) {
      return Response.json({ error: "Invalid credentials." }, { status: 401 });
    }

    const token = signSessionToken({
      sub: user.id,
      email: user.email,
      role: user.role,
    });

    await setSessionCookie(token);

    return Response.json({ success: true });
  } catch (error) {
    console.error("[AUTH] Login failed:", error);
    return Response.json({ error: "Internal server error." }, { status: 500 });
  }
}
