const publicPage = /^\/(?:en(?:\/|$))?(?:about|venues(?:\/[^/]+)?|engineers|toolkit|resources|tools\/break-even)?$/;
const routerHeaders = ["RSC", "Next-Router-State-Tree", "Next-Router-Prefetch",
  "Next-Router-Segment-Prefetch", "Next-Url", "X-Vinext-Interception-Context",
  "X-Vinext-Interception-Id", "X-Vinext-Mounted-Slots", "X-Vinext-Rsc-Render-Mode", "X-Vinext-Rsc-State-Fingerprint"];

// Up to FRESH a copy is served as is; up to REVALIDATE it is served while a new
// one renders. Older copies are only a fallback for a failed render, so edits
// and visibility changes still reach visitors within minutes.
const FRESH_SECONDS = 60;
const REVALIDATE_SECONDS = 600;
const KEEP_SECONDS = 86_400;
const renderedAt = "x-matrix-rendered-at";

// Locale is determined by the path. Other cookies and all tree/flight
// requests bypass this document cache, as do personalised or filtered URLs.
export function publicPageCacheKey(request: Request, version?: string): Request | undefined {
  if (!version || (request.method !== "GET" && request.method !== "HEAD")) return;
  // Uptime checks and crawlers often send */* or no Accept header at all.
  const accept = request.headers.get("accept");
  if (accept && !accept.includes("text/html") && !accept.includes("*/*")) return;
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

export function storePublicPage(response: Response, now = Date.now()): Response | undefined {
  const locale = response.headers.get("content-language");
  if (response.status !== 200 || (locale !== "ko" && locale !== "en") ||
      !response.headers.get("content-type")?.startsWith("text/html") ||
      response.headers.getSetCookie().some(cookie => !cookie.startsWith(`matrix_locale=${locale};`))) return;
  const stored = new Response(response.clone().body, response);
  stored.headers.delete("set-cookie");
  stored.headers.set("cache-control", `public, max-age=${KEEP_SECONDS}`);
  stored.headers.set(renderedAt, String(now));
  return stored;
}

export function servePublicPage(stored: Response, secure: boolean, state = "hit"): Response {
  const response = new Response(stored.body, stored);
  const locale = response.headers.get("content-language");
  response.headers.set("cache-control", "no-store, must-revalidate");
  response.headers.set("set-cookie", `matrix_locale=${locale}; Path=/; Max-Age=31536000; SameSite=Lax${secure ? "; Secure" : ""}`);
  response.headers.delete(renderedAt);
  response.headers.set("x-matrix-document-cache", state);
  return response;
}

type PageOptions = {
  cache: Pick<Cache, "match" | "put">;
  render: (request: Request) => Promise<Response>;
  waitUntil: (promise: Promise<unknown>) => void;
  now?: () => number;
};

export async function serveCachedPage(request: Request, key: Request, options: PageOptions): Promise<Response> {
  const { cache, waitUntil, now = Date.now } = options;
  const secure = new URL(request.url).protocol === "https:";
  const page = request.method === "HEAD" ? new Request(request, { method: "GET" }) : request;
  const reply = (response: Response) => request.method === "HEAD" ? new Response(null, response) : response;

  const render = async () => {
    const response = await options.render(page);
    if (response.status >= 500) return response;
    // Read the whole page first: a render stopped halfway must not be sent or stored.
    const complete = new Response(response.body && await response.arrayBuffer(), response);
    const stored = storePublicPage(complete, now());
    if (stored) waitUntil(cache.put(key, stored).catch(() => {}));
    return complete;
  };

  let saved: Response | undefined;
  try { saved = await cache.match(key); }
  catch { /* A cache outage must not prevent a live render. */ }
  const age = saved ? (now() - Number(saved.headers.get(renderedAt))) / 1000 : Infinity;
  if (saved && age < REVALIDATE_SECONDS) {
    if (age >= FRESH_SECONDS) waitUntil(render().catch(() => {}));
    return reply(servePublicPage(saved, secure, age < FRESH_SECONDS ? "hit" : "stale"));
  }

  let failed: Response | undefined;
  // Without a saved copy, try once more: the first render often pays for startup.
  for (let attempt = 0; attempt < (saved ? 1 : 2); attempt++) {
    try {
      const response = await render();
      if (response.status < 500) return reply(response);
      failed = response;
    } catch (error) {
      console.error("Page render failed:", error instanceof Error ? error.message : "Unknown error");
    }
  }
  if (saved) return reply(servePublicPage(saved, secure, "fallback"));
  return reply(failed ?? new Response("잠시 후 다시 시도해 주세요. / Please try again shortly.", {
    status: 503, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "retry-after": "5" },
  }));
}
