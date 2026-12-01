const publicPage = /^\/(?:en(?:\/|$))?(?:about|venues(?:\/[^/]+)?|engineers|toolkit|resources|tools\/break-even)?$/;
const routerHeaders = ["RSC", "Next-Router-State-Tree", "Next-Router-Prefetch",
  "Next-Router-Segment-Prefetch", "Next-Url", "X-Vinext-Interception-Context",
  "X-Vinext-Interception-Id", "X-Vinext-Mounted-Slots", "X-Vinext-Rsc-Render-Mode", "X-Vinext-Rsc-State-Fingerprint"];

// Locale is determined by the path. Other cookies and all tree/flight
// requests bypass this document cache, as do personalised or filtered URLs.
export function publicPageCacheKey(request: Request, version?: string): Request | undefined {
  if (!version || request.method !== "GET" || !request.headers.get("accept")?.includes("text/html")) return;
  const { headers } = request;
  const cookie = headers.get("cookie");
  if (headers.has("authorization") || (cookie && !/^matrix_locale=(ko|en)$/.test(cookie.trim())) ||
      routerHeaders.some(header => headers.has(header)) || headers.has("range") ||
      headers.has("purpose") || headers.has("sec-purpose")) return;
  const url = new URL(request.url);
  if (url.search || !publicPage.test(url.pathname)) return;
  url.searchParams.set("__matrix_document", version);
  return new Request(url);
}

export function storePublicPage(response: Response): Response | undefined {
  const locale = response.headers.get("content-language");
  if (response.status !== 200 || (locale !== "ko" && locale !== "en") ||
      !response.headers.get("content-type")?.startsWith("text/html") ||
      response.headers.getSetCookie().some(cookie => !cookie.startsWith(`matrix_locale=${locale};`))) return;
  const stored = new Response(response.clone().body, response);
  stored.headers.delete("set-cookie");
  stored.headers.set("cache-control", "public, max-age=60");
  return stored;
}

export function servePublicPage(stored: Response, secure: boolean): Response {
  const response = new Response(stored.body, stored);
  const locale = response.headers.get("content-language");
  response.headers.set("cache-control", "no-store, must-revalidate");
  response.headers.set("set-cookie", `matrix_locale=${locale}; Path=/; Max-Age=31536000; SameSite=Lax${secure ? "; Secure" : ""}`);
  response.headers.set("x-matrix-document-cache", "hit");
  return response;
}
