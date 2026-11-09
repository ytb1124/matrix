import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPublicDataFetch } from '../lib/public-data-cache.ts';

const origin = 'https://catalogue.supabase.co';
const key = 'public-test-key';
const request = (query = 'select=*', headers = {}) => new Request(`${origin}/rest/v1/venues?${query}`, {
  headers: { apikey: key, authorization: `Bearer ${key}`, ...headers },
});
const json = (body = [{ slug: 'one' }]) => Response.json(body);

test('anonymous reads deduplicate, vary by slug, and expire after five minutes', async () => {
  let calls = 0, time = 0;
  const read = createPublicDataFetch(origin, key, { now: () => time, fetcher: async () => { calls++; return json(); } });
  const responses = await Promise.all(Array.from({ length: 5 }, () => read(request('slug=eq.one'))));
  for (const response of responses) assert.deepEqual(await response.json(), [{ slug: 'one' }]);
  assert.equal(calls, 1);
  await read(request('slug=eq.one')); assert.equal(calls, 1);
  await read(request('slug=eq.two')); assert.equal(calls, 2);
  time = 300_001;
  await read(request('slug=eq.one')); assert.equal(calls, 3);
});

test('public responses persist across fetcher instances through the edge cache', async () => {
  const store = new Map(); let calls = 0;
  const cache = {
    async match(request) { return store.get(request.url)?.clone(); },
    async put(request, response) { store.set(request.url, response); },
  };
  const fetcher = async () => { calls++; return json(); };
  await createPublicDataFetch(origin, key, { cache, fetcher })(request());
  const response = await createPublicDataFetch(origin, key, { cache, fetcher })(request());
  assert.equal(calls, 1); assert.equal(response.headers.get('cache-control'), 'public, max-age=300');
  assert.ok(![...store.keys()][0].includes(key));
});

test('user sessions, cookies, writes, auth and private tables always bypass cache', async () => {
  let calls = 0, cacheCalls = 0;
  const read = createPublicDataFetch(origin, key, {
    fetcher: async () => { calls++; return json(); },
    cache: { async match() { cacheCalls++; }, async put() { cacheCalls++; } },
  });
  const inputs = [
    request('', { authorization: 'Bearer user-session' }), request('', { cookie: 'session=private' }),
    new Request(`${origin}/rest/v1/venues`, { method: 'POST', body: '{}', headers: { apikey: key, authorization: `Bearer ${key}` } }),
    new Request(`${origin}/auth/v1/user`), new Request(`${origin}/rest/v1/member_profiles`),
    new Request(`https://other.test/rest/v1/venues`),
  ];
  for (const input of inputs) { await read(input.clone()); await read(input.clone()); }
  assert.equal(calls, 12); assert.equal(cacheCalls, 0);
});

test('errors, empty records and malformed JSON never poison later reads', async () => {
  for (const first of [new Response('oops', { status: 503 }), json([]), Response.json(null), new Response('oops', { headers: { 'content-type': 'application/json' } })]) {
    let calls = 0;
    const read = createPublicDataFetch(origin, key, { fetcher: async () => ++calls === 1 ? first : json() });
    await read(request()); await read(request()); await read(request());
    assert.equal(calls, 2);
  }
});

test('cache failures fall back to the origin without failing public pages', async () => {
  const read = createPublicDataFetch(origin, key, {
    fetcher: async () => json(),
    cache: { async match() { throw Error('offline'); }, async put() { throw Error('offline'); } },
  });
  assert.deepEqual(await (await read(request())).json(), [{ slug: 'one' }]);
});

test('representations have separate keys and decoded cache bodies drop compression headers', async () => {
  let calls = 0;
  const read = createPublicDataFetch(origin, key, { fetcher: async () => {
    calls++;
    return new Response(JSON.stringify([{ name: '공연장' }]), { headers: {
      'content-type': 'application/json', 'content-encoding': 'gzip', 'content-length': '10',
    } });
  } });
  const first = await read(request());
  assert.equal(first.headers.get('content-encoding'), null); assert.equal(first.headers.get('content-length'), null);
  assert.deepEqual(await first.json(), [{ name: '공연장' }]);
  await read(request('', { accept: 'application/vnd.pgrst.object+json' }));
  await read(request('', { prefer: 'count=exact' }));
  assert.equal(calls, 3);
});
