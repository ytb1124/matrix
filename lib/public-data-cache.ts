import { createClient } from "@supabase/supabase-js";

// Only anonymous, public catalogue reads use this fetcher. Auth/admin clients
// must keep the normal fetch implementation.
const TTL_SECONDS = 300;
type ResponseCache = Pick<Cache, "match" | "put">;
type Options = { fetcher?: typeof fetch; cache?: ResponseCache; now?: () => number; ttl?: number };

export function createPublicDataFetch(origin: string, key: string, options: Options = {}): typeof fetch {
  const fetcher = options.fetcher ?? fetch;
  const now = options.now ?? Date.now;
  const ttl = options.ttl ?? TTL_SECONDS;
  const memory = new Map<string, { response: Response; expires: number }>();
  const pending = new Map<string, Promise<Response>>();
  let keyHash: Promise<string> | undefined;
  return async (input, init) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    const authorization = request.headers.get("authorization");
    if (request.method !== "GET" || url.origin !== new URL(origin).origin ||
        !/^\/rest\/v1\/(venues|engineers)$/.test(url.pathname) ||
        request.headers.get("apikey") !== key || authorization !== `Bearer ${key}` ||
        request.headers.has("cookie")) return fetcher(request);

    keyHash ??= crypto.subtle.digest("SHA-256", new TextEncoder().encode(key))
      .then((bytes) => Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join(""));
    const cacheUrl = new URL(url);
    cacheUrl.searchParams.set("__matrix_public_cache", `v1-${await keyHash}`);
    cacheUrl.searchParams.set("__matrix_public_variant", JSON.stringify(
      ["accept", "accept-profile", "prefer", "range"].map((name) => request.headers.get(name)),
    ));
    const id = cacheUrl.href;
    const cacheRequest = new Request(id);
    const edge = options.cache ?? (globalThis.caches as CacheStorage & { default?: ResponseCache } | undefined)?.default;
    const cached = memory.get(id);
    if (cached && cached.expires > now()) return cached.response.clone();
    memory.delete(id);
    const existing = pending.get(id);
    if (existing) return (await existing).clone();

    const work = (async () => {
      try {
        const hit = await edge?.match(cacheRequest);
        if (hit) return hit;
      } catch { /* Cache outages must not make public pages unavailable. */ }
      // This cache already deduplicates catalogue reads. Passing the signal
      // explicitly opts out of the renderer's second, stream-teeing deduper.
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
      // The cached body is decoded text, so transport headers from the origin
      // (compressed byte length/encoding) no longer describe it.
      headers.delete("content-encoding");
      headers.delete("content-length");
      headers.delete("vary");
      headers.set("Cache-Control", `public, max-age=${ttl}`);
      const stored = new Response(body, { headers });
      // Bounded isolate-local fallback, also deduplicating metadata/page reads.
      if (memory.size >= 8) memory.delete(memory.keys().next().value!);
      memory.set(id, { response: stored.clone(), expires: now() + ttl * 1000 });
      try { await edge?.put(cacheRequest, stored.clone()); } catch { /* Best effort. */ }
      return stored;
    })();
    pending.set(id, work);
    try { return (await work).clone(); } finally { pending.delete(id); }
  };
}

let client: ReturnType<typeof createClient> | undefined;
let clientConfig = "";
export function publicDataClient(url: string, key: string) {
  const config = `${url}\n${key}`;
  if (!client || clientConfig !== config) {
    client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { fetch: createPublicDataFetch(url, key) },
    });
    clientConfig = config;
  }
  return client;
}
