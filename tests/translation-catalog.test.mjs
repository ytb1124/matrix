import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { changedChunksSql, createCatalogReader } from '../lib/translations/catalog.ts';

const schema = fs.readFileSync(new URL('../lib/translations/schema.sql', import.meta.url), 'utf8');

test('existing translations migrate once and changes replace only the affected dictionary chunks', async () => {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec(schema.slice(0, schema.indexOf('CREATE TABLE IF NOT EXISTS translation_catalog_chunks')));
    const add = db.prepare("INSERT INTO translations(source,english,status) VALUES(?,?,'ready')");
    for (let i = 0; i < 200; i++) add.run('공연장 ' + i, 'Venue ' + i);
    const name = '공연장 "A.B"\\홀';
    add.run(name, 'Hall A');
    db.exec(schema);
    const sizes = [];
    const statement = db.prepare(changedChunksSql);
    const binding = { prepare: () => ({ bind: version => ({ all: () => {
      const results = statement.all(version); sizes.push(results.length); return { results };
    } }) }) };
    const read = createCatalogReader();
    const original = await read(binding);
    assert.equal(original.entries.size, 201);
    assert.ok(sizes[0] <= 64);
    db.exec(schema);
    assert.equal(await read(binding), original);
    assert.equal(sizes.at(-1), 0);
    assert.match(db.prepare('EXPLAIN QUERY PLAN ' + changedChunksSql).get(0).detail, /USING INDEX translation_catalog_revision/);

    db.prepare("UPDATE translations SET english=?,updated_by='admin' WHERE source=?").run('Edited', name);
    const edited = await read(binding);
    assert.deepEqual(edited.entries.get(name), ['Edited', 1]);
    assert.deepEqual(original.entries.get(name), ['Hall A', 0]);
    assert.equal(sizes.at(-1), 1);
    db.prepare("UPDATE translations SET source=? WHERE source=?").run('새 이름', name);
    assert.equal((await read(binding)).entries.has(name), false);
    db.prepare("UPDATE translations SET status='pending' WHERE source=?").run('새 이름');
    assert.equal((await read(binding)).entries.has('새 이름'), false);
    db.prepare("UPDATE translations SET status='ready' WHERE source=?").run('새 이름');
    assert.equal((await read(binding)).entries.get('새 이름')[0], 'Edited');
    db.prepare("DELETE FROM translations WHERE source=?").run('새 이름');
    assert.equal((await read(binding)).entries.size, 200);
  } finally { db.close(); }
});

test('a delayed older response or failed refresh cannot replace a newer complete snapshot', async () => {
  let resolveFirst;
  const first = new Promise(resolve => { resolveFirst = resolve; });
  const chunk = revision => ({ results: [{ bucket: 0, revision, entries: JSON.stringify({ '공연장': ['Version ' + revision, 1] }) }] });
  const replies = [() => first, () => chunk(2), () => { throw new Error('Unavailable'); }];
  const binding = { prepare: () => ({ bind: () => ({ all: () => replies.shift()() }) }) };
  const read = createCatalogReader();
  const delayed = read(binding);
  const latest = await read(binding);
  resolveFirst(chunk(1));
  assert.equal(await delayed, latest);
  assert.equal(await read(binding), latest);
});
