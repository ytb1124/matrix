import { WorkerEntrypoint } from "cloudflare:workers";
import app from "vinext/server/fetch-handler";
import { publicPageCacheKey, serveCachedPage } from "./site-page-cache";

type SiteEnv = Cloudflare.Env & { MATRIX_VERSION?: { id: string } };

/** Renders in its own invocation, so a render stopped by the CPU limit reaches
 * the default handler as a failed call instead of ending the visitor's request. */
export class SiteRenderer extends WorkerEntrypoint<SiteEnv> {
  async fetch(request: Request): Promise<Response> {
    return app.fetch(request, this.env, this.ctx);
  }
}

export default {
  async fetch(request: Request, env: SiteEnv, context: ExecutionContext): Promise<Response> {
    const cache = (globalThis.caches as CacheStorage & { default?: Cache } | undefined)?.default;
    const key = publicPageCacheKey(request, env.MATRIX_VERSION?.id);
    if (!cache || !key) return app.fetch(request, env, context);
    const renderer = (context as unknown as { exports?: { SiteRenderer?: Pick<Fetcher, "fetch"> } }).exports?.SiteRenderer;
    return serveCachedPage(request, key, {
      cache,
      render: page => renderer ? renderer.fetch(page) : app.fetch(page, env, context),
      waitUntil: promise => context.waitUntil(promise),
    });
  },
} satisfies ExportedHandler<SiteEnv>;
