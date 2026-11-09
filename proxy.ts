import { NextRequest, NextResponse } from "next/server";
import { siteMigrationResponse } from "./lib/site-migration";

export function proxy(request: NextRequest) {
  const migration = siteMigrationResponse(request.nextUrl);
  if (migration) return migration;
  const url = request.nextUrl.clone();
  const englishPath = /^\/en(?:\/|$)/.test(url.pathname);
  const path = englishPath ? url.pathname.slice(3) || "/" : url.pathname;
  const admin = /^\/admin(?:\/|$)/.test(path);
  if (englishPath && admin) { url.pathname = path; return NextResponse.redirect(url); }
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-matrix-locale", englishPath && !admin ? "en" : "ko");
  requestHeaders.set("x-matrix-pathname", path);
  // Explicit paths make both versions shareable and cache-safe. Language
  // preference never silently changes the URL or an authentication callback.
  if (englishPath) url.pathname = path;
  const response = englishPath
    ? NextResponse.rewrite(url, { request: { headers: requestHeaders } })
    : NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Language", englishPath && !admin ? "en" : "ko");
  if (!admin) response.cookies.set("matrix_locale",englishPath ? "en" : "ko",{path:"/",sameSite:"lax",maxAge:31536000,secure:request.nextUrl.protocol === "https:"});
  return response;
}

export const config = {
  matcher: [
    "/((?!api|_next|files|icons|optimized-venue-images|.*\\..*).*)",
    // Document navigation also covers old bookmarks with dots in the pathname.
    {
      source: "/:path*",
      has: [
        { type: "host", value: "matrix\\.ytb1124\\.workers\\.dev" },
        { type: "header", key: "accept", value: ".*text/html.*" },
      ],
    },
  ],
};
