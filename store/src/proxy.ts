import { NextResponse, type NextRequest } from "next/server";
import { isLaunched, PREVIEW_COOKIE } from "@/data/launch";
import { SCANNER_PATH } from "@/lib/client-ip";

/**
 * Before launch, every page is answered with the coming-soon page. It is a
 * rewrite, so the address bar keeps the URL the visitor typed and a reload
 * after the countdown shows that page for real.
 */
export function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  const previewKey = process.env.STORE_PREVIEW_KEY;

  // Vulnerability scanners: a bare 404, without rendering a page.
  if (SCANNER_PATH.test(pathname)) return new NextResponse(null, { status: 404 });

  // The link of our emails must work before the launch too.
  if (pathname === "/unsubscribe") return NextResponse.next();

  if (isLaunched()) {
    return pathname === "/coming-soon" ? NextResponse.redirect(new URL("/", request.url)) : NextResponse.next();
  }

  // Owner preview: /?preview=<key> unlocks the real shop in this browser.
  if (previewKey && searchParams.get("preview") === previewKey) {
    const url = request.nextUrl.clone();
    url.searchParams.delete("preview");
    const res = NextResponse.redirect(url);
    res.cookies.set(PREVIEW_COOKIE, previewKey, { httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 30, path: "/" });
    return res;
  }
  if (previewKey && request.cookies.get(PREVIEW_COOKIE)?.value === previewKey) return NextResponse.next();

  if (pathname === "/coming-soon") return NextResponse.next();
  return NextResponse.rewrite(new URL("/coming-soon", request.url));
}

export const config = {
  // Everything except Next internals and files with an extension (images, logo, favicon…).
  // Plus scanner files (.php, .env…), which the first pattern skips for having an extension.
  matcher: [
    "/((?!_next/static|_next/image|.*\\.[a-zA-Z0-9]+$).*)",
    "/(.*\\.(?:php\\d?|aspx?|jsp|cgi|env|ini|sql|bak|old|swp|git)(?:/.*)?)",
  ],
};
