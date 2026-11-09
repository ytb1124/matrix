import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

test('certifications migration validates drafts and publishes only on admin approval, preserving older requests', async () => {
  const db = new PGlite();
  const migration = await fs.readFile('supabase/migrations/20261103000000_engineer_certifications.sql', 'utf8');
  try {
    await db.exec(`create role anon; create role authenticated;
      create function public.is_admin() returns boolean language sql as $$select current_setting('test.admin',true) = 'true'$$;
      create table public.engineers(id uuid primary key, user_id uuid, status text,
        display_name text, headline text, bio text, region text, career_start_year integer,
        roles text[], activity_areas text[], specialties text[], genres text[], skills text[],
        equipment jsonb, credits jsonb, venue_experiences jsonb, links jsonb,
        contact_url text, sns_url text, portfolio_url text, profile_image_url text,
        profile_image_storage_path text, services jsonb, career_history jsonb);
      create table public.engineer_profile_updates(engineer_id uuid primary key, user_id uuid, status text, proposed jsonb, rejection_reason text);
      insert into public.engineers(id,user_id,status,display_name) values('10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','approved','테스트');`);
    await db.exec(migration);
    await db.exec(migration);
    const id = '10000000-0000-0000-0000-000000000001';
    const certifications = [{ name: '무대예술전문인 음향 2급', issuer: '국립중앙극장', date: '2024-02-29' }];
    const current = async () => (await db.query('select certifications from public.engineers')).rows[0].certifications;
    assert.deepEqual(await current(), []);
    for (const invalid of [null, {}, [{ name: '', issuer: '', date: '' }], [{ name: '자격증', issuer: '', date: '2025-02-29' }], Array.from({ length: 26 }, () => certifications[0])]) {
      await assert.rejects(db.query('update public.engineers set certifications=$1::jsonb', [JSON.stringify(invalid)]), /자격증/);
    }
    await db.query("insert into public.engineer_profile_updates select id,user_id,'pending',to_jsonb(e)||jsonb_build_object('certifications',$1::jsonb),null from public.engineers e", [JSON.stringify(certifications)]);
    assert.deepEqual(await current(), []);
    await db.exec("set test.admin='false'");
    await assert.rejects(db.query('select public.review_engineer_profile_update($1,true)', [id]), /관리자/);
    await db.exec("set test.admin='true'");
    await db.query('select public.review_engineer_profile_update($1,true)', [id]);
    assert.deepEqual(await current(), certifications);
    await db.exec("update public.engineer_profile_updates set status='pending', proposed=proposed-'certifications'");
    await db.query('select public.review_engineer_profile_update($1,true)', [id]);
    assert.deepEqual(await current(), certifications);
    await db.exec(`update public.engineer_profile_updates set status='pending', proposed=jsonb_set(proposed,'{certifications}','[]')`);
    await db.query('select public.review_engineer_profile_update($1,true)', [id]);
    assert.deepEqual(await current(), []);
    await assert.rejects(db.exec(`update public.engineer_profile_updates set proposed=jsonb_set(proposed,'{certifications}','[{"name":"invalid","issuer":"","date":"2025-13-01"}]')`), /자격증/);

    // Homepage media stays inside the existing reviewed credits JSON, so a
    // pending revision cannot change the live homepage or lose nested links.
    const projects = [{ project: '라이브 프로젝트', artist: '', role: 'FOH', venue: '', date: '2026', description: '공연 소개', url: '', featured: true, category: 'live', imageUrl: 'https://example.test/photo.jpg', roleDescription: '시스템 설계', resources: [{ label: '영상', url: 'https://example.test/video' }] }];
    await db.query("update public.engineer_profile_updates set status='pending', proposed=jsonb_set(proposed,'{credits}',$1::jsonb)", [JSON.stringify(projects)]);
    assert.equal((await db.query('select credits from public.engineers')).rows[0].credits, null);
    await db.query('select public.review_engineer_profile_update($1,true)', [id]);
    assert.deepEqual((await db.query('select credits from public.engineers')).rows[0].credits, projects);
  } finally { await db.close(); }
});
