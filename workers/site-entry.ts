import app from "vinext/server/fetch-handler";
import { publicPageCacheKey, storePublicPage, servePublicPage } from "./site-page-cache";

type SiteEnv = Cloudflare.Env & { MATRIX_VERSION?: { id: string } };

export default {
  async fetch(request: Request, env: SiteEnv, context: ExecutionContext): Promise<Response> {
    const cache = (globalThis.caches as CacheStorage & { default?: Cache } | undefined)?.default;
    const key = publicPageCacheKey(request, env.MATRIX_VERSION?.id);
    if (cache && key) {
      try {
        const hit = await cache.match(key);
        if (hit) return servePublicPage(hit, new URL(request.url).protocol === "https:");
      } catch { /* A cache outage must not prevent a live render. */ }
    }

    const response: Response = await app.fetch(request, env, context);
    if (cache && key) {
      const stored = storePublicPage(response);
      if (stored) context.waitUntil(cache.put(key, stored).catch(() => {}));
    }
    return response;
  },
} satisfies ExportedHandler<SiteEnv>;
