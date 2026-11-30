import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

test('public homepage addresses are assigned once and hidden when a profile is unpublished', async () => {
  const db = new PGlite();
  const migration = await readFile(new URL('../supabase/migrations/20261111000000_engineer_homepage_addresses.sql', import.meta.url), 'utf8');
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create table public.engineers (
        id uuid primary key default gen_random_uuid(), slug text not null unique,
        display_name text not null, status text not null default 'approved',
        is_public boolean not null default true, consent_confirmed boolean not null default true,
        approved_at timestamptz, created_at timestamptz not null default now()
      );
      grant select on public.engineers to anon;
      insert into public.engineers(slug, display_name, created_at) values
        ('legacy-first', '홍길동', '2026-01-01'),
        ('legacy-second', '  홍길동  ', '2026-02-01'),
        ('legacy-reserved', 'ＡＤＭＩＮ', '2026-03-01'),
        ('legacy-latin', '  DJ / Sound  ', '2026-03-01');
      insert into public.engineers(slug, display_name, status, is_public)
      values ('legacy-draft', '공개 대기', 'draft', false);
    `);
    await db.exec(migration);
    await db.exec(migration);
    const addresses = async () => (await db.query(
      'select slug from public.engineer_homepage_addresses order by slug collate "C"'
    )).rows.map(({ slug }) => slug);
    assert.deepEqual(await addresses(), ['admin-engineer', 'dj-sound', '홍길동', '홍길동-2']);

    await db.exec("update public.engineers set status = 'approved', is_public = true where slug = 'legacy-draft'");
    await db.exec("update public.engineers set display_name = '새 활동명', is_public = false where slug = 'legacy-first'");
    await db.exec('set role anon');
    assert.deepEqual(await addresses(), ['admin-engineer', 'dj-sound', '공개-대기', '홍길동-2']);
    await assert.rejects(db.exec("delete from public.engineer_homepage_addresses"), /permission denied/);

    await db.exec('reset role');
    await db.exec("update public.engineers set is_public = true where slug = 'legacy-first'");
    await db.exec("insert into public.engineers(slug, display_name) values ('legacy-third', '홍길동')");
    assert.deepEqual(await addresses(), ['admin-engineer', 'dj-sound', '공개-대기', '홍길동', '홍길동-2', '홍길동-3']);
  } finally {
    await db.close();
  }
});
