import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { test } from 'node:test';
import { Miniflare } from 'miniflare';

const cacheSource = readFileSync(new URL('../lib/public-data-cache.ts', import.meta.url), 'utf8')
  .replace(/^import .*\n/, '')
  .replace(/export function publicDataClient[\s\S]*$/, '');

test('Cloudflare Worker requests can reuse completed data and fail independently', { timeout: 10_000 }, async () => {
  const worker = new Miniflare({ modules: true, compatibilityDate: '2026-05-22', script: stripTypeScriptTypes(cacheSource) + `
    let calls = 0;
    const origin = 'https://catalogue.supabase.co', key = 'test-key';
    const read = createPublicDataFetch(origin, key, {
      cache: { async match() {}, async put() {} },
      async fetcher(request, { signal }) {
        calls++;
        if (signal.aborted) throw signal.reason;
        if (calls === 1) await new Promise((_, reject) => {
          signal.addEventListener('abort', () => reject(signal.reason), { once: true });
        });
        return Response.json([{ slug: 'engineer' }]);
      },
    });
    export default { async fetch(request) {
      const path = new URL(request.url).pathname;
      if (path === '/started') return Response.json(calls);
      const lookup = new Request(origin + '/rest/v1/engineers', {
        headers: { apikey: key, authorization: 'Bearer ' + key },
        signal: AbortSignal.timeout(path === '/first' ? 1_000 : 3_000),
      });
      try { return Response.json(await (await read(lookup)).json()); }
      catch (error) { return new Response(String(error), { status: 503 }); }
    }};
  ` });
  try {
    const call = path => worker.dispatchFetch(`http://localhost/${path}`, { signal: AbortSignal.timeout(5_000) });
    await worker.ready;
    const first = call('first');
    for (let i = 0; i < 20 && await (await call('started')).json() === 0; i++) {
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    const [expired, independent] = await Promise.all([first, call('second')]);
    assert.equal(expired.status, 503);
    assert.match(await expired.text(), /TimeoutError/);
    assert.equal(independent.status, 200);
    assert.deepEqual(await independent.json(), [{ slug: 'engineer' }]);

    const warmed = await call('third');
    assert.equal(warmed.status, 200);
    assert.deepEqual(await warmed.json(), [{ slug: 'engineer' }]);
    assert.equal(await (await call('started')).json(), 2);
  } finally {
    await worker.dispose();
  }
});
