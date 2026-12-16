import "server-only";
import { ZodError } from "zod";
import { isMobileApiEnabled } from "@/lib/env";
import { revalidatePortfolioFromRoute } from "@/lib/cache-tags";
import { extractClientIp, hashClientIp } from "@/lib/rate-limit";
import {
  verifyMobileBearerRequest,
  type MobileAuthContext,
} from "@/lib/mobile-auth";
import {
  ServiceError,
  type ServiceExecutionContext,
} from "@/lib/services/context";

const SECURITY_HEADERS: Record<string, string> = {
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Content-Type-Options": "nosniff",
};

export function mobileJsonResponse(
  body: unknown,
  init?: { status?: number; headers?: Record<string, string> },
): Response {
  return Response.json(body, {
    status: init?.status ?? 200,
    headers: {
      ...SECURITY_HEADERS,
      ...(init?.headers ?? {}),
    },
  });
}

export function isHttpsRequest(req: Request): boolean {
  const forwardedProto = req.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  if (forwardedProto) {
    return forwardedProto === "https";
  }
  try {
    return new URL(req.url).protocol === "https:";
  } catch {
    return false;
  }
}

export function checkMobileGate(req: Request): Response | null {
  // Read request-scoped headers and query before checking the env gate so GET routes stay dynamic.
  void req.headers.get("authorization");
  const https = isHttpsRequest(req);
  try {
    void new URL(req.url).searchParams.get("_v");
  } catch {
    // Ignore malformed URLs here; handled downstream if needed.
  }

  if (!isMobileApiEnabled()) {
    return mobileJsonResponse({ error: "Not found." }, { status: 404 });
  }
  if (process.env.NODE_ENV === "production" && !https) {
    return mobileJsonResponse(
      { error: "HTTPS is required in production." },
      { status: 403 },
    );
  }
  return null;
}

export function mapMobileErrorResponse(error: unknown): Response {
  if (error instanceof ServiceError) {
    return mobileJsonResponse(
      { error: error.message },
      { status: error.statusCode },
    );
  }

  if (error instanceof ZodError) {
    return mobileJsonResponse(
      {
        error:
          error.issues[0]?.message ||
          "Please check the submitted fields and try again.",
      },
      { status: 400 },
    );
  }

  const code =
    typeof error === "object" && error !== null && "code" in error
      ? (error as { code?: unknown }).code
      : undefined;
  if (code === "P2025") {
    return mobileJsonResponse({ error: "Record not found." }, { status: 404 });
  }
  if (code === "P2002") {
    return mobileJsonResponse(
      { error: "A record with that unique identifier already exists." },
      { status: 409 },
    );
  }
  if (code === "P2003") {
    return mobileJsonResponse(
      { error: "Referenced parent record does not exist." },
      { status: 400 },
    );
  }

  console.error("[mobile-api] Unhandled error:", error);
  return mobileJsonResponse(
    { error: "Unable to process request." },
    { status: 500 },
  );
}

export function toMobileContext(auth: MobileAuthContext): ServiceExecutionContext {
  return {
    actor: {
      actorId: auth.userId,
      email: auth.email,
      source: "mobile",
      deviceName: auth.deviceName,
      ipAddress: auth.ipHash,
    },
    invalidate: revalidatePortfolioFromRoute,
  };
}

export async function parseJsonBody<T = unknown>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new ServiceError("Invalid JSON request body.", 400);
  }
}

export async function handlePublicMobileRoute(
  req: Request,
  handler: (args: { req: Request; ipHash: string }) => Promise<Response>,
): Promise<Response> {
  const gated = checkMobileGate(req);
  if (gated) return gated;

  try {
    const ipHash = hashClientIp(extractClientIp(req));
    return await handler({ req, ipHash });
  } catch (error) {
    return mapMobileErrorResponse(error);
  }
}

export async function handleProtectedMobileRoute(
  req: Request,
  handler: (args: {
    req: Request;
    auth: MobileAuthContext;
    ctx: ServiceExecutionContext;
  }) => Promise<Response>,
): Promise<Response> {
  const gated = checkMobileGate(req);
  if (gated) return gated;

  try {
    const ipHash = hashClientIp(extractClientIp(req));
    const auth = await verifyMobileBearerRequest(req, ipHash);
    if (!auth) {
      return mobileJsonResponse({ error: "Unauthorized." }, { status: 401 });
    }
    const ctx = toMobileContext(auth);
    return await handler({ req, auth, ctx });
  } catch (error) {
    return mapMobileErrorResponse(error);
  }
}

export function mobileCsvResponse(csv: string, filename: string): Response {
  return new Response(csv, {
    status: 200,
    headers: {
      ...SECURITY_HEADERS,
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
