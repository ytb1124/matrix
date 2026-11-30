import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

test('Kakao owners can publish approved profiles without changing approval or ownership', async () => {
  const db = new PGlite();
  const owner = '10000000-0000-0000-0000-000000000001';
  const other = '10000000-0000-0000-0000-000000000002';
  const approved = '20000000-0000-0000-0000-000000000001';
  const pending = '20000000-0000-0000-0000-000000000002';
  const version = '2026-11-01T00:00:00Z';
  const migration = await readFile(new URL('../supabase/migrations/20261111010000_engineer_owner_publication.sql', import.meta.url), 'utf8');
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      grant usage on schema auth to authenticated, anon;
      create table auth.identities(user_id uuid, provider text);
      create function auth.jwt() returns jsonb language sql stable
        as $$select current_setting('test.jwt', true)::jsonb$$;
      create function auth.uid() returns uuid language sql stable
        as $$select (auth.jwt()->>'sub')::uuid$$;
      create function public.is_admin() returns boolean language sql stable
        as $$select coalesce(auth.jwt()->>'sub', '') = '10000000-0000-0000-0000-000000000003'$$;
      create table public.engineers (
        id uuid primary key, user_id uuid not null, slug text not null, status text not null,
        is_public boolean, consent_confirmed boolean, approved_at timestamptz, updated_at timestamptz,
        rejection_reason text, display_name text, headline text, bio text, region text, career_start_year integer,
        roles text[], activity_areas text[], specialties text[], genres text[], skills text[],
        equipment jsonb, credits jsonb, venue_experiences jsonb, links jsonb, contact_url text,
        sns_url text, portfolio_url text, profile_image_url text, profile_image_storage_path text,
        services jsonb, career_history jsonb, certifications jsonb
      );
      create table public.engineer_profile_updates(engineer_id uuid primary key, user_id uuid, status text);
      alter table public.engineers enable row level security;
      grant select on public.engineers to anon, authenticated;
      grant insert, update on public.engineers to authenticated;
      create policy engineer_read on public.engineers for select
        using ((status = 'approved' and is_public and consent_confirmed) or user_id = auth.uid());
      create policy engineer_insert on public.engineers for insert to authenticated
        with check (user_id = auth.uid() and status = 'draft' and not is_public);
      create policy engineer_admin on public.engineers for all
        using (public.is_admin()) with check (public.is_admin());
      insert into auth.identities values ('${owner}', 'kakao'), ('${owner}', 'email'), ('${other}', 'kakao');
      insert into public.engineers (id,user_id,slug,status,is_public,consent_confirmed,approved_at,updated_at,
        display_name,headline,roles,contact_url,profile_image_url,services) values
        ('${approved}','${owner}','owner','approved',true,true,'${version}','${version}',
          '활동명','기존 소개','{FOH}','tel:01012345678','https://example.test/photo.jpg','[{}]'),
        ('${pending}','${owner}','registration','draft',false,true,null,'${version}',
          '새 등록','최초 신청','{FOH}','tel:01012345678','https://example.test/photo.jpg','[{}]');
      insert into public.engineer_profile_updates values ('${approved}','${owner}','pending');
      create function public.touch_test_engineer() returns trigger language plpgsql as $$
      begin new.updated_at := now(); return new; end $$;
      create trigger engineers_touch_updated_at before update on public.engineers
        for each row execute function public.touch_test_engineer();
    `);
    await db.exec(migration);
    await db.exec(migration);
    await db.exec(`create trigger guard_engineer_submission before insert or update on public.engineers
      for each row execute function public.guard_engineer_submission()`);
    const login = (sub, method) => db.query("select set_config('test.jwt', $1, false)", [JSON.stringify({ sub, amr: [{ method }] })]);
    const publish = (id, profile, timestamp = version) => db.query(
      'select public.publish_own_engineer_profile($1, $2, $3)', [id, JSON.stringify(profile), timestamp],
    );

    await db.exec('set role authenticated');
    await login(owner, 'otp');
    await assert.rejects(publish(approved, { headline: '이메일 수정' }), /카카오로 로그인/);
    await login(other, 'oauth');
    await assert.rejects(publish(approved, { headline: '다른 사용자 수정' }), /본인 공개 프로필/);

    await login(owner, 'oauth');
    await assert.rejects(publish(pending, { headline: '최초 등록' }), /본인 공개 프로필/);
    await assert.rejects(db.exec(`update public.engineers set status='approved' where id='${pending}'`), /허용되지 않은 상태 변경/);
    await db.exec(`update public.engineers set status='pending' where id='${pending}'`);
    assert.equal((await db.query("update public.engineers set headline = '직접 쓰기' where slug = 'owner' returning id")).rows.length, 0);
    await assert.rejects(publish(approved, { contact_url: 'javascript:example' }), /공개 연락처/);
    await publish(approved, { headline: '바로 공개', slug: '다른주소', user_id: other, is_public: false, status: 'draft' });
    await assert.rejects(publish(approved, { headline: '오래된 편집' }), /최근 변경/);

    await db.exec('set role anon');
    await login(null, 'anonymous');
    assert.deepEqual((await db.query('select user_id, slug, headline, status from public.engineers')).rows, [
      { user_id: owner, slug: 'owner', headline: '바로 공개', status: 'approved' },
    ]);
    await assert.rejects(publish(approved, {}), /permission denied/);
    await db.exec('reset role');
    assert.equal((await db.query('select * from public.engineer_profile_updates')).rows.length, 0);
    assert.equal((await db.query("select status from public.engineers where slug = 'registration'")).rows[0].status, 'pending');
  } finally {
    await db.close();
  }
});
