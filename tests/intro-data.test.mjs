import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mapIntroVenue, mapIntroVenueSpecs, mapIntroEngineer, loadIntroData } from '../lib/intro-data.ts';
import { sizeBands, roleKey } from '../components/matrix-intro/content/data.ts';

const venue = (overrides = {}) => ({
  id: 'v1', slug: 'registered-hall', name: '등록 공연장', area_label: '합정',
  audio_systems: { foh_console: '등록 콘솔 32ch' }, ...overrides,
});
const engineer = (overrides = {}) => ({
  id: 'e1', slug: 'Sung Min Kwak', display_name: '등록 엔지니어',
  status: 'approved', is_public: true, consent_confirmed: true,
  roles: ['Sound Engineer'], genres: ['밴드'], ...overrides,
});

function fixture(venueResult, engineerResult) {
  const queries = [];
  return {
    queries,
    from(table) {
      const query = { table, filters: [] }; queries.push(query);
      const chain = {
        select(columns) { query.columns = columns; return chain; },
        eq(...filter) { query.filters.push(filter); return chain; },
        order() { return chain; }, abortSignal() { return chain; },
        then(resolve, reject) {
          const result = table === 'venues' ? venueResult : engineerResult;
          return (result instanceof Error ? Promise.reject(result) : Promise.resolve(result)).then(resolve, reject);
        },
      };
      return chain;
    },
  };
}

test('registered equipment stays accurate and absent data never gains invented sources or dates', () => {
  const specs = mapIntroVenueSpecs(venue({
    audio_systems: [{ foh_console: '실제 콘솔', main_pa: '' }],
    venue_staff: { sound_engineer_included: false, external_engineer_allowed: false },
    rental_rates: [{ day_type: 'weekday', price_krw: 0 }],
    last_checked_at: null, updated_at: '2026-10-24T03:00:00Z', sources: [],
  }));
  assert.equal(specs.console.value, '실제 콘솔');
  assert.equal(specs.console.status, 'provided');
  assert.equal(specs.console.source, '출처 미기록');
  assert.equal(specs.console.checked, '공연장 확인일 미기록');
  assert.equal(specs.pa.value, undefined);
  assert.equal(specs.pa.status, 'unknown');
  assert.match(specs.engineer.value, /미포함/);
  assert.match(specs.engineer.value, /동행 불가/);
  assert.equal(mapIntroVenue(venue({ rental_rates: [{ day_type: 'weekday', price_krw: 0 }] }), 0).rental.value, '평일 0원부터');
  assert.equal(mapIntroVenue(venue({ slug: '' }), 0), null);
});

test('unknown capacity is excluded from size filters and seated capacity is never called standing capacity', () => {
  const missing = mapIntroVenue(venue({ capacity_people: ' ' }), 0);
  assert.equal(missing.capacity, null);
  for (const band of sizeBands.slice(1)) assert.equal(band.test(missing), false);
  const known = mapIntroVenue(venue({ seated_capacity: 72, standing_capacity: 150 }), 1);
  assert.equal(known.capacity, 150);
  assert.equal(known.capacityLabel, '좌석 72명 · 스탠딩 150명');
  assert.equal(sizeBands[2].test(known), true);
  assert.ok(known.cells.every((cell) => cell >= 0 && cell < 64));
});

test('only approved public consenting engineers are mapped, with encoded profile links and no private fields', () => {
  for (const change of [{ status: 'pending' }, { is_public: false }, { consent_confirmed: false }]) {
    assert.equal(mapIntroEngineer(engineer(change), 0), null);
  }
  const result = mapIntroEngineer(engineer({ email: 'private@example.test', user_id: 'private-id', headline: '', region: '서울' }), 0);
  assert.equal(result.href, '/engineers/Sung%20Min%20Kwak');
  assert.equal(result.note, '서울');
  assert.equal(result.email, undefined);
  assert.equal(result.user_id, undefined);
  assert.equal(roleKey(' Sound   Engineer '), roleKey('sound engineer'));
});

test('one failed query preserves the other dataset and never substitutes fictional records', async () => {
  const client = fixture({ data: null, error: { message: 'unavailable' } }, { data: [engineer()], error: null });
  const result = await loadIntroData(client);
  assert.equal(result.venuesAvailable, false);
  assert.deepEqual(result.venues, []);
  assert.equal(result.engineersAvailable, true);
  assert.equal(result.engineers[0].name, '등록 엔지니어');
  assert.deepEqual(client.queries[1].filters, [['status', 'approved'], ['is_public', true], ['consent_confirmed', true]]);
  assert.ok(!/email|user_id|contact|bio/.test(client.queries[1].columns));
  const rejected = await loadIntroData(fixture({ data: [venue()], error: null }, new Error('offline')));
  assert.equal(rejected.venues.length, 1);
  assert.equal(rejected.engineersAvailable, false);
});

test('a successful empty result is distinguished from a failed read', async () => {
  const result = await loadIntroData(fixture({ data: [], error: null }, { data: [], error: null }));
  assert.deepEqual(result, { venues: [], engineers: [], venuesAvailable: true, engineersAvailable: true });
});

test('venue photos use the registered cover order and the current public storage host', () => {
  const result = mapIntroVenue(venue({ venue_images: [
    { public_url: 'https://old.supabase.co/storage/v1/object/public/venue-images/second.jpg', sort_order: 2 },
    { public_url: 'javascript:alert(1)', sort_order: -1 },
    { storage_path: 'hall/첫 사진.jpg', sort_order: 0, created_at: '2026-10-02' },
    { public_url: 'https://photos.example.test/first.jpg', sort_order: 0, created_at: '2026-10-01' },
  ] }), 0, 'https://current.supabase.co');
  assert.deepEqual(result.imageUrls, [
    'https://photos.example.test/first.jpg',
    'https://current.supabase.co/storage/v1/object/public/venue-images/hall/%EC%B2%AB%20%EC%82%AC%EC%A7%84.jpg',
    'https://current.supabase.co/storage/v1/object/public/venue-images/second.jpg',
  ]);
  assert.deepEqual(mapIntroVenue(venue(), 0).imageUrls, []);
});

test('profile images support both stored URLs and storage paths without inventing missing photos', () => {
  assert.equal(mapIntroEngineer(engineer({ profile_image_url: 'https://photos.example.test/profile.jpg' }), 0).imageUrl, 'https://photos.example.test/profile.jpg');
  assert.equal(mapIntroEngineer(engineer({ profile_image_storage_path: 'person/my face.jpg' }), 0, 'https://current.supabase.co').imageUrl,
    'https://current.supabase.co/storage/v1/object/public/engineer-images/person/my%20face.jpg');
  assert.equal(mapIntroEngineer(engineer(), 0).imageUrl, null);
  assert.equal(mapIntroEngineer(engineer({ is_public: false, profile_image_url: 'https://photos.example.test/private.jpg' }), 0), null);
});

test('minimum booking totals do not appear as an hourly price', () => {
  const rental = (rate) => mapIntroVenue(venue({ rental_rates: [{ day_type: 'hourly', ...rate }] }), 0).rental.value;
  assert.equal(rental({ price_krw: 540000, included_hours: 4, raw_text: '시간당 13만5천원 / 최소 4시간 54만원' }), '시간당 13만5천원 / 최소 4시간 54만원');
  assert.equal(rental({ price_krw: 140000, included_hours: 2 }), '최소 2시간 140,000원부터');
  assert.equal(rental({ price_krw: 50000 }), '시간당 50,000원부터');
});
