import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs/promises';
import ts from 'typescript';

// Resolve the app's aliases while exercising the real query/client/cache code.
let source = await fs.readFile(new URL('../lib/venue-data.ts', import.meta.url), 'utf8');
for (const [specifier, file] of Object.entries({
  '@/lib/equipment-files': 'equipment-files.ts', '@/lib/venues': 'venues.ts', './public-data-cache': 'public-data-cache.ts',
})) source = source.replace(JSON.stringify(specifier), JSON.stringify(new URL(`../lib/${file}`, import.meta.url).href));
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { getVenueBySlug } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);

test('detail and metadata fetch exactly one venue, share a cached read and preserve missing-record 404s', async () => {
  const previous = { fetch: globalThis.fetch, url: process.env.NEXT_PUBLIC_SUPABASE_URL, key: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY };
  const requests = [];
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://query-fixture.supabase.co';
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'fixture-public-key';
  globalThis.fetch = async (request) => {
    const url = new URL(request.url); requests.push(url);
    assert.equal(url.searchParams.get('limit'), '1');
    const slug = url.searchParams.get('slug');
    return Response.json(slug === 'eq.registered-hall' ? [{ id: 'v1', slug: 'registered-hall', name: '등록 공연장' }] : []);
  };
  try {
    const [metadata, page] = await Promise.all([getVenueBySlug('registered-hall'), getVenueBySlug('registered-hall')]);
    assert.equal(metadata.name, '등록 공연장'); assert.equal(page.id, 'v1');
    assert.equal(requests.length, 1); assert.equal(requests[0].searchParams.get('slug'), 'eq.registered-hall');
    assert.equal(await getVenueBySlug('missing'), undefined);
    assert.equal(requests.length, 2);
  } finally {
    globalThis.fetch = previous.fetch;
    for (const [name, value] of [['NEXT_PUBLIC_SUPABASE_URL', previous.url], ['NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', previous.key]]) {
      if (value === undefined) delete process.env[name]; else process.env[name] = value;
    }
  }
});
