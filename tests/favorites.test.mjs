import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs/promises';
import ts from 'typescript';
import { loadFavorites, writeFavorite } from '../lib/favorites.ts';

// Compile the store's extensionless app import for Node's TS test runner.
const storeSource = (await fs.readFile(new URL('../lib/favorites-store.ts', import.meta.url), 'utf8')).replace("'./favorites'", JSON.stringify(new URL('../lib/favorites.ts', import.meta.url).href));
const storeJS = ts.transpileModule(storeSource, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { createFavoritesStore } = await import(`data:text/javascript;base64,${Buffer.from(storeJS).toString('base64')}`);
const deferred = () => { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject }; };
const tick = () => new Promise((done) => setImmediate(done));
const venue = { kind: 'venue', id: 'hall' }, engineer = { kind: 'engineer', id: 'sound' };

function clientFixture(result) {
  const calls = [];
  const client = { from(table) {
    const call = { table, filters: [] }; calls.push(call);
    const chain = {
      select(value) { call.select = value; return chain; },
      insert(value) { call.insert = value; return chain; },
      delete() { call.delete = true; return chain; },
      eq(...filter) { call.filters.push(filter); return chain; },
      order() { return chain; },
      abortSignal() { return Promise.resolve(typeof result === 'function' ? result(call) : result); },
    };
    return chain;
  } };
  return { client, calls };
}

test('reads only the current owner’s IDs, newest first, with no profile/contact projection', async () => {
  const f = clientFixture((call) => ({ data: call.table === 'venue_favorites' ? [{ venue_id: 'hall', created_at: '2026-10-20' }] : [{ engineer_id: 'sound', created_at: '2026-10-24' }] }));
  assert.deepEqual((await loadFavorites(f.client, 'owner')).map((item) => item.kind), ['engineer', 'venue']);
  assert.equal(f.calls.length, 2);
  for (const call of f.calls) { assert.deepEqual(call.filters, [['user_id', 'owner']]); assert.match(call.select, /^(venue|engineer)_id,created_at$/); }
});

test('writes bind both the owner and target, duplicate saves succeed, other failures surface', async () => {
  const f = clientFixture({ error: null });
  await writeFavorite(f.client, 'owner', venue, true);
  await writeFavorite(f.client, 'owner', engineer, false);
  assert.deepEqual(f.calls[0].insert, { user_id: 'owner', venue_id: 'hall' });
  assert.deepEqual(f.calls[1].filters, [['user_id', 'owner'], ['engineer_id', 'sound']]);
  await writeFavorite(clientFixture({ error: { code: '23505' } }).client, 'owner', venue, true);
  await assert.rejects(writeFavorite(clientFixture({ error: { code: '42501' } }).client, 'owner', venue, true));
  await assert.rejects(loadFavorites(clientFixture({ error: { code: '42501' } }).client, 'owner'));
});

test('optimistic save/remove share state, suppress duplicate clicks and restore only a failed target', async () => {
  const writes = [], pending = [];
  const store = createFavoritesStore({ read: async () => [], write: async (...args) => { writes.push(args); const d = deferred(); pending.push(d); return d.promise; } });
  store.setOwner('owner'); await tick();
  const first = store.toggle(venue);
  assert.equal(store.getSnapshot().items.length, 1);
  assert.equal(await store.toggle(venue), null);
  const second = store.toggle(engineer);
  pending[0].reject(new Error('network')); pending[1].resolve();
  assert.ok((await first).error); assert.equal((await second).saved, true);
  assert.deepEqual(store.getSnapshot().items.map((item) => item.kind), ['engineer']);
  const remove = store.toggle(engineer);
  assert.equal(store.getSnapshot().items.length, 0);
  pending[2].reject(new Error('network')); await remove;
  assert.equal(store.getSnapshot().items[0].id, engineer.id);
  assert.equal(writes.length, 3);
});

test('sign-out/account changes discard old reads and writes, including returning to the same account', async () => {
  const reads = [], write = deferred();
  const store = createFavoritesStore({ read: async (owner) => { const d = deferred(); reads.push({ owner, ...d }); return d.promise; }, write: () => write.promise });
  store.setOwner('a'); store.setOwner('b');
  reads[0].resolve([{ ...venue, createdAt: '2026-10-24' }]);
  reads[1].resolve([]); await tick();
  assert.equal(store.getSnapshot().userId, 'b'); assert.deepEqual(store.getSnapshot().items, []);
  const save = store.toggle(venue);
  store.setOwner(null); assert.deepEqual(store.getSnapshot().items, []);
  store.setOwner('b'); reads[2].resolve([]); await tick();
  write.reject(new Error('stale')); assert.equal(await save, null);
  assert.equal(store.getSnapshot().ready, true); assert.deepEqual(store.getSnapshot().items, []);
});

test('a refresh started before a save cannot overwrite the optimistic result', async () => {
  let refresh;
  let count = 0;
  const store = createFavoritesStore({ read: () => ++count === 1 ? Promise.resolve([]) : (refresh = deferred()).promise, write: async () => {} });
  store.setOwner('owner'); await tick();
  const reload = store.reload();
  await store.toggle(venue);
  refresh.resolve([]); await reload;
  assert.equal(store.getSnapshot().items[0].id, venue.id);
});

test('load failures are errors, never empty-state success or silently written unknown state', async () => {
  let writes = 0;
  const store = createFavoritesStore({ read: async () => { throw new Error('private error body'); }, write: async () => { writes++; } });
  store.setOwner('owner'); await tick();
  assert.equal(store.getSnapshot().ready, false); assert.ok(store.getSnapshot().error);
  assert.doesNotMatch(store.getSnapshot().error, /private error/);
  const result = await store.toggle(venue); assert.ok(result.error); assert.equal(writes, 0);
});
