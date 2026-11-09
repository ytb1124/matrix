/** Import manually reviewed public facts; no website scraping. Default: dry run.
 * node --env-file=.env.local scripts/import-mule-reviewed.mjs [--apply]
 */
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
const dir = new URL('../data/import/mule-2026-11-04/', import.meta.url);
const input = JSON.parse(await fs.readFile(new URL('venues.json', dir), 'utf8'));
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const check = (r, label) => { if (r.error) throw new Error(`${label}: ${r.error.message}`); return r.data; };
const existing = check(await db.from('venues').select('*'), 'read existing venues');
const sources = check(await db.from('sources').select('venue_id,url,source_url'), 'read sources');
const normalize = s => String(s).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const additions = []; const skipped = [];
for (const item of input) {
  if (item.source_posted_at < '2025-11-04' || item.source_posted_at > '2026-11-04') throw new Error(`${item.name}: outside requested date window`);
  const duplicate = existing.find(v => v.slug === item.slug || normalize(v.name) === normalize(item.name)) || sources.find(s => [s.url, s.source_url].some(u => u && new RegExp(`(?:idx=|/club/)${item.source_id}(?:&|$)`).test(u)));
  if (duplicate) { skipped.push(item.name); continue; }
  if (item.geocode_candidates.length !== 1) throw new Error(`${item.name}: ambiguous geocode`);
  const geo = item.geocode_candidates[0];
  const query = item.address_display.match(/^서울 \S+ \S+ \d+(?:-\d+)?/)[0].replace(/^서울 /, '서울특별시 ');
  if (![geo.roadAddress, geo.jibunAddress].some(a => a === query || a.startsWith(query + ' '))) throw new Error(`${item.name}: address mismatch`);
  const venue = {
    slug: item.slug, name: item.name, venue_type: '공연장', district: item.address_display.split(' ')[1],
    neighborhood: geo.jibunAddress.split(' ')[2], area_label: item.area_label, address_display: item.address_display,
    official_url: item.official_url, active_status: '운영 상태 확인 필요',
    standing_capacity: item.standing_capacity, seated_capacity: item.seated_capacity,
    capacity_people: item.capacity_people ?? item.standing_capacity ?? item.seated_capacity,
    latitude: geo.latitude, longitude: geo.longitude, location_verified: true,
    geocoded_at: new Date().toISOString(), geocoded_address: geo.roadAddress,
    address_hash: createHash('sha256').update(item.address_display).digest('hex'),
    verification_status: 'needs_review', last_checked_at: '2026-11-04', general_notes: item.general_notes,
    price_notes: item.price_notes ?? null, phone: item.phone ?? null,
  };
  additions.push({ item, venue });
}
await fs.writeFile(new URL('plan.json', dir), JSON.stringify({date:'2026-11-04', cutoff:'2025-11-04', additions: additions.map(x => x.venue), skipped}, null, 2) + '\n');
console.log(JSON.stringify({mode:process.argv.includes('--apply')?'apply':'dry-run', existing:existing.length,additions:additions.length,skipped,names:additions.map(x=>x.venue.name)}));
if (!process.argv.includes('--apply')) process.exit(0);
const backup = new URL(`before-${Date.now()}.json`, dir);
await fs.writeFile(backup, JSON.stringify({venues:existing,sources},null,2)+'\n');
const result = [];
for (const {item,venue} of additions) {
  const created = check(await db.from('venues').insert(venue).select('id,slug,name').single(),item.name);
  const url = `https://www.mule.co.kr/m/club/${item.source_id}`;
  const sourceRows = [{venue_id:created.id,kind:'mule',source_type:'mule',url,source_url:url,source_title:`${item.name} 대관 안내`,source_posted_at:item.source_posted_at,posted_at:item.source_posted_at,checked_at:'2026-11-04',verification_status:'online_post',notes:'로컬 브라우저에서 게시글 확인. 온라인 광고 정보이며 운영자 직접 확인은 하지 않음.'}];
  if (item.slug === 'babydoll') sourceRows.push({venue_id:created.id,kind:'mule',source_type:'mule',url:'https://www.mule.co.kr/m/club/64763774',source_url:'https://www.mule.co.kr/m/club/64763774',source_title:'베이비돌 주소 교차 확인',source_posted_at:'2025-02-12',checked_at:'2026-11-04',verification_status:'online_post',notes:'최근 광고 65243305의 주소 보완용 동일 운영자 게시글. 신규 등록의 최근성 판단에는 사용하지 않음.'});
  if (item.slug === 'vox-cellar') sourceRows.push({venue_id:created.id,kind:'other',source_type:'other',url:item.official_url,source_url:item.official_url,source_title:'복스셀러 네이버 장소 주소',checked_at:'2026-11-04',verification_status:'online_post'});
  check(await db.from('sources').insert(sourceRows),item.name+' source');
  if(item.audio) check(await db.from('audio_systems').insert({venue_id:created.id,...item.audio}),item.name+' audio');
  result.push(created);
  await fs.writeFile(new URL('result.json',dir),JSON.stringify({created:result,skipped},null,2)+'\n');
}
const persisted = check(await db.from('venues').select('id,slug,name,location_verified,sources(id)').in('slug',result.map(x=>x.slug)),'verify');
if (persisted.length !== result.length || persisted.some(v=>!v.location_verified || !v.sources.length)) throw new Error('Post-import verification failed');
console.log(JSON.stringify({verified: persisted.length, total:existing.length+persisted.length}));
