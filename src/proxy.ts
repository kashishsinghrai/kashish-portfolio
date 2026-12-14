import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const SESSION_COOKIE_NAME = "ks_admin_session";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/admin") || pathname.startsWith("/api/admin")) {
    // Allow /admin (in M1) and /admin/login without redirect; deeper /admin/* routes require cookie presence.
    const isLoginPath = pathname === "/admin" || pathname === "/admin/login";
    if (!isLoginPath && pathname.startsWith("/admin/")) {
      const hasCookie = Boolean(request.cookies.get(SESSION_COOKIE_NAME)?.value);
      if (!hasCookie) {
        return NextResponse.redirect(new URL("/admin", request.url));
      }
    }

    const response = NextResponse.next();
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"],
};
