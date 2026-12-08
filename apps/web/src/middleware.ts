import { NextResponse, type NextRequest } from "next/server";
import {
  extractSubdomainSlug,
  isPrimaryAppHost,
  normalizeHostname,
} from "@/modules/public-site/hostResolver";

export function middleware(request: NextRequest) {
  const hostname = normalizeHostname(request.headers.get("host"));
  const { pathname } = request.nextUrl;

  // Never intercept API routes or Next.js internals
  if (
    pathname.startsWith("/api/") ||
    pathname.startsWith("/_next/") ||
    pathname === "/favicon.ico"
  ) {
    return NextResponse.next();
  }

  if (isPrimaryAppHost(hostname)) {
    return NextResponse.next();
  }

  // Resolve *.yarvohealth.in subdomain to /c/[slug]
  const slug = extractSubdomainSlug(hostname);
  if (slug) {
    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = pathname === "/" ? `/c/${slug}` : `/c/${slug}${pathname}`;
    return NextResponse.rewrite(rewriteUrl);
  }

  // Unknown host must return 404, never a default tenant
  const notFoundUrl = request.nextUrl.clone();
  notFoundUrl.pathname = "/clinic-not-found";
  return NextResponse.rewrite(notFoundUrl, { status: 404 });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
