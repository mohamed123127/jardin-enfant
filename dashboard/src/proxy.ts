import { NextResponse, type NextRequest } from "next/server";
import { SCANNER_PATH, visitorIp } from "@/lib/client-ip";

/**
 * Calls to /api go on to the backend (rewrites in next.config.ts). They carry
 * the internal key and the visitor's IP, so the backend counts its limits
 * (sign-in attempts above all) per visitor and not against this server.
 * Both headers are set here, so a browser cannot send its own.
 */
export function proxy(request: NextRequest) {
  if (SCANNER_PATH.test(request.nextUrl.pathname)) return new NextResponse(null, { status: 404 });
  if (!request.nextUrl.pathname.startsWith("/api/")) return NextResponse.next();

  const headers = new Headers(request.headers);
  headers.delete("x-internal-key");
  headers.delete("x-client-ip");
  const key = process.env.INTERNAL_API_KEY;
  const ip = visitorIp(request.headers);
  if (key) headers.set("x-internal-key", key);
  if (ip) headers.set("x-client-ip", ip);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: [
    "/api/:path*",
    "/(.*\\.(?:php\\d?|aspx?|jsp|cgi|env|ini|sql|bak|old|swp|git)(?:/.*)?)",
    "/(wp-.*|wordpress.*|xmlrpc.*|phpmyadmin.*|cgi-bin.*|vendor/.*|\\.git.*|\\.env.*)",
  ],
};
