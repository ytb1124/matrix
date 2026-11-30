import { createClient } from "@supabase/supabase-js";

// Only anonymous, public catalogue reads use this fetcher. Auth/admin clients
// must keep the normal fetch implementation.
const TTL_SECONDS = 300;
type ResponseCache = Pick<Cache, "match" | "put">;
type Options = { fetcher?: typeof fetch; cache?: ResponseCache; now?: () => number; ttl?: number };
type CachedData = { body: string; headers: [string, string][]; expires: number };

function responseFrom(data: CachedData): Response {
  return new Response(data.body, { headers: data.headers });
}

export function createPublicDataFetch(origin: string, key: string, options: Options = {}): typeof fetch {
  const fetcher: typeof fetch = options.fetcher ?? ((input, init) => fetch(input, init));
  const now = options.now ?? Date.now;
  const ttl = options.ttl ?? TTL_SECONDS;
  // Worker invocations cannot share response streams or wait on another
  // invocation's fetch. Only completed, plain data can cross requests here.
  const memory = new Map<string, CachedData>();
  let keyHash: string | undefined;
  return async (input, init) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    const authorization = request.headers.get("authorization");
    if (request.method !== "GET" || url.origin !== new URL(origin).origin ||
        !/^\/rest\/v1\/(venues|engineers)$/.test(url.pathname) ||
        request.headers.get("apikey") !== key || authorization !== `Bearer ${key}` ||
        request.headers.has("cookie")) return fetcher(request);

    keyHash ??= Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key))),
      (byte) => byte.toString(16).padStart(2, "0")).join("");
    const cacheUrl = new URL(url);
    cacheUrl.searchParams.set("__matrix_public_cache", `v1-${keyHash}`);
    cacheUrl.searchParams.set("__matrix_public_variant", JSON.stringify(
      ["accept", "accept-profile", "prefer", "range"].map((name) => request.headers.get(name)),
    ));
    const id = cacheUrl.href;
    const cacheRequest = new Request(id);
    const edge = options.cache ?? (globalThis.caches as CacheStorage & { default?: ResponseCache } | undefined)?.default;
    const cached = memory.get(id);
    if (cached && cached.expires > now()) return responseFrom(cached);
    memory.delete(id);

    try {
      const hit = await edge?.match(cacheRequest);
      if (hit) return hit;
    } catch { /* Cache outages must not make public pages unavailable. */ }
    // Pass the signal explicitly to bypass vinext's fetch deduper and keep
    // cancellation and response bodies owned by this request.
    const response = await fetcher(request, { signal: request.signal });
    if (response.status !== 200 || response.headers.has("set-cookie") ||
        !response.headers.get("content-type")?.includes("application/json")) return response;
    // Avoid caching failures/missing records or an unexpectedly large payload.
    const body = await response.clone().text();
    if (body.length > 2_000_000) return response;
    let data: unknown;
    try { data = JSON.parse(body); } catch { return response; }
    if (!Array.isArray(data) || data.length === 0) return response;
    const headers = new Headers(response.headers);
    // Transport headers no longer describe the decoded body.
    headers.delete("content-encoding");
    headers.delete("content-length");
    headers.delete("vary");
    headers.set("Cache-Control", `public, max-age=${ttl}`);
    const stored: CachedData = { body, headers: [...headers], expires: now() + ttl * 1000 };
    if (!memory.has(id) && memory.size >= 8) memory.delete(memory.keys().next().value!);
    memory.set(id, stored);
    try { await edge?.put(cacheRequest, responseFrom(stored)); } catch { /* Best effort. */ }
    return responseFrom(stored);
  };
}

let catalogueFetch: typeof fetch;
let clientConfig = "";
export function publicDataClient(url: string, key: string, useCache = true): ReturnType<typeof createClient> {
  if (!useCache) {
    return createClient(url, key, { accessToken: async () => key, global: {
      fetch: (input, init) => {
        const request = new Request(input, init);
        return fetch(request, { signal: request.signal, cache: "no-store" });
      },
    } });
  }
  const config = `${url}\n${key}`;
  if (!catalogueFetch || clientConfig !== config) {
    catalogueFetch = createPublicDataFetch(url, key);
    clientConfig = config;
  }
  // This client only reads anonymous catalogue data and never opens a session.
  return createClient(url, key, { accessToken: async () => key, global: { fetch: catalogueFetch } });
}
