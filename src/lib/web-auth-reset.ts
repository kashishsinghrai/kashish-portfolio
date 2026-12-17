import "server-only";
import { ZodError } from "zod";
import { ServiceError } from "@/lib/services/context";
import { assertSameOrigin } from "@/lib/csrf";
import { extractClientIp, hashClientIp } from "@/lib/rate-limit";

export async function handleWebAuthResetRoute(
  req: Request,
  handler: (args: { body: unknown; ipHash: string }) => Promise<unknown>,
): Promise<Response> {
  try {
    if (!assertSameOrigin(req)) {
      return Response.json(
        { error: "Invalid request origin." },
        { status: 403 },
      );
    }

    const body: unknown = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return Response.json(
        { error: "Invalid JSON request body." },
        { status: 400 },
      );
    }

    const ipHash = hashClientIp(extractClientIp(req));
    const data = await handler({ body, ipHash });
    return Response.json(data, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof ServiceError) {
      return Response.json(
        { error: error.message },
        { status: error.statusCode },
      );
    }
    if (error instanceof ZodError) {
      return Response.json(
        {
          error:
            error.issues[0]?.message ||
            "Please check the submitted fields and try again.",
        },
        { status: 400 },
      );
    }
    console.error("[auth-reset] Unexpected error:", error);
    return Response.json(
      { error: "Unable to process request right now." },
      { status: 500 },
    );
  }
}
