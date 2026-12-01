import type { SupabaseClient } from '@supabase/supabase-js';
import { publicDataClient } from './public-data-cache.ts';
import type { IntroData, IntroVenue, IntroEngineer, IntroVenueSpecs, SpecValue } from '../components/matrix-intro/content/data';

type Row = Record<string, unknown>;
const text = (value: unknown) => typeof value === 'string' ? value.trim() : '';
const rows = (value: unknown): Row[] => Array.isArray(value) ? value.filter((item): item is Row => !!item && typeof item === 'object') : [];
const first = (value: unknown): Row => {
  if (Array.isArray(value)) return rows(value)[0] ?? {};
  return value && typeof value === 'object' ? value as Row : {};
};
const texts = (value: unknown): string[] => Array.isArray(value) ? value.map(text).filter(Boolean) : [];
const number = (value: unknown): number | null => {
  if ((typeof value !== 'string' && typeof value !== 'number') || typeof value === 'string' && !value.trim()) return null;
  const result = Number(value);
  return Number.isFinite(result) && result >= 0 ? result : null;
};
const join = (values: unknown[]) => [...new Set(values.map(text).filter(Boolean))].join(' · ');
const cells = (index: number) => [0, 1, 8, 9].map((offset) => (index * 7 + offset) % 64);
const unknown = (): SpecValue => ({ status: 'unknown' });
const date = (value: unknown) => /^\d{4}-\d{2}-\d{2}$/.test(text(value).slice(0, 10)) ? text(value).slice(0, 10).replaceAll('-', '.') : '';

function publicImageUrl(raw: unknown, path: unknown, bucket: string, supabaseUrl: string): string | null {
  const base = supabaseUrl.replace(/\/$/, '');
  try {
    const url = new URL(text(raw));
    if (url.protocol === 'https:' || url.protocol === 'http:') {
      return base && url.pathname.startsWith('/storage/v1/object/')
        ? `${base}${url.pathname}${url.search}`
        : url.href;
    }
  } catch { /* A storage path can still supply the public image. */ }
  const storagePath = text(path);
  return base && storagePath
    ? `${base}/storage/v1/object/public/${bucket}/${storagePath.split('/').map(encodeURIComponent).join('/')}`
    : null;
}

export function mapIntroVenue(row: Row, index: number, supabaseUrl = ''): IntroVenue | null {
  const id = text(row.id), slug = text(row.slug), name = text(row.name);
  if (!id || !slug || !name) return null;
  const imageUrls = [...new Set(rows(row.venue_images)
    .sort((a, b) => (number(a.sort_order) ?? 0) - (number(b.sort_order) ?? 0) || text(a.created_at).localeCompare(text(b.created_at)))
    .map((image) => publicImageUrl(image.public_url, image.storage_path, 'venue-images', supabaseUrl))
    .filter((url): url is string => url !== null))];
  const seated = number(row.seated_capacity), standing = number(row.standing_capacity), general = number(row.capacity_people);
  const capacities = [general, seated, standing].filter((v): v is number => v !== null);
  const capacityLabel = seated !== null || standing !== null
    ? [seated !== null ? `좌석 ${seated}명` : '', standing !== null ? `스탠딩 ${standing}명` : ''].filter(Boolean).join(' · ')
    : general !== null ? `최대 ${general}명` : null;
  const dayLabels: Record<string, string> = { weekday: '평일', friday: '금요일', saturday: '토요일', sunday: '일요일', holiday: '공휴일', hourly: '시간당' };
  const rates = rows(row.rental_rates);
  const rate = ['weekday', 'friday', 'saturday', 'sunday', 'holiday', 'hourly'].map((day) => rates.find((r) => r.day_type === day && (number(r.price_krw) !== null || text(r.raw_text)))).find(Boolean);
  let rental = '';
  if (rate) {
    const day = text(rate.day_type);
    const amount = number(rate.price_krw);
    const raw = text(rate.raw_text);
    const hours = number(rate.included_hours);
    if (day === 'hourly' && hours !== null && hours > 1) {
      rental = raw || (amount !== null ? `최소 ${hours}시간 ${amount.toLocaleString('ko-KR')}원부터` : '');
    } else {
      rental = amount !== null ? `${dayLabels[day]} ${amount.toLocaleString('ko-KR')}원부터` : raw;
    }
  }
  return {
    id, name, href: `/venues/${encodeURIComponent(slug)}`, imageUrls, area: text(row.area_label) || '기타',
    capacity: capacities.length ? Math.max(...capacities) : null, capacityLabel,
    rental: rental ? { value: rental, status: 'provided' } : unknown(), cells: cells(index),
  };
}

export function mapIntroVenueSpecs(row: Row): IntroVenueSpecs {
  const audio = first(row.audio_systems), staff = first(row.venue_staff);
  const equipment = rows(row.venue_equipment), sources = rows(row.sources);
  const source = sources.length ? `공연장 출처 ${sources.length}건` : '출처 미기록';
  // Venue-level provenance is labelled as such, never as verification of a field.
  const checked = date(row.last_checked_at);
  const value = (raw: unknown): SpecValue => text(raw)
    ? { value: text(raw), status: 'provided', source, checked: checked ? `공연장 확인 ${checked}` : '공연장 확인일 미기록' }
    : unknown();
  const byCategory = (categories: string[]) => join(equipment.filter((item) => categories.includes(text(item.category))).map((item) => item.raw_description));
  const support = join([
    typeof staff.sound_engineer_included === 'boolean' ? `음향 엔지니어 ${staff.sound_engineer_included ? '포함' : '미포함'}` : '',
    typeof staff.house_engineer_available === 'boolean' ? `상주 엔지니어 ${staff.house_engineer_available ? '가능' : '없음'}` : '',
    typeof staff.external_engineer_allowed === 'boolean' ? `외부 엔지니어 ${staff.external_engineer_allowed ? '동행 가능' : '동행 불가'}` : '',
  ]);
  return {
    console: value(audio.foh_console), pa: value(audio.main_pa), monitor: value(audio.monitor_system),
    mic: value(join([audio.wired_mics, audio.wireless_mics])), di: value(audio.di_boxes),
    backline: value(byCategory(['drums', 'guitar_amp', 'bass_amp', 'keyboard', 'backline_notes'])),
    light: value(byCategory(['lighting_fixture', 'moving_light', 'follow_spot', 'lighting_console', 'lighting_notes'])),
    engineer: value(support),
  };
}

export function mapIntroEngineer(row: Row, index: number, supabaseUrl = ''): IntroEngineer | null {
  if (row.status !== 'approved' || row.is_public !== true || row.consent_confirmed !== true) return null;
  const id = text(row.id), slug = text(row.slug), name = text(row.display_name);
  if (!id || !slug || !name) return null;
  return {
    id, name, href: `/engineers/${encodeURIComponent(slug)}`, roles: texts(row.roles), genres: texts(row.genres),
    imageUrl: publicImageUrl(row.profile_image_url, row.profile_image_storage_path, 'engineer-images', supabaseUrl),
    note: text(row.headline) || text(row.region) || texts(row.activity_areas).join(' · '), cells: cells(index + 4),
  };
}

const unavailable = (): IntroData => ({ venues: [], engineers: [], venuesAvailable: false, engineersAvailable: false });

export async function loadIntroData(client: Pick<SupabaseClient, 'from'>, supabaseUrl = ''): Promise<IntroData> {
  const results = await Promise.allSettled([
    client.from('venues').select('id,slug,name,area_label,capacity_people,seated_capacity,standing_capacity,venue_images(public_url,storage_path,sort_order,created_at),rental_rates(day_type,price_krw,raw_text,included_hours)').order('name').abortSignal(AbortSignal.timeout(6000)),
    client.from('engineers').select('id,slug,display_name,profile_image_url,profile_image_storage_path,roles,genres,headline,region,activity_areas,status,is_public,consent_confirmed').eq('status', 'approved').eq('is_public', true).eq('consent_confirmed', true).order('display_name').abortSignal(AbortSignal.timeout(6000)),
  ]);
  const read = (index: number) => {
    const result = results[index];
    return result.status === 'fulfilled' && !result.value.error && Array.isArray(result.value.data) ? rows(result.value.data) : null;
  };
  const venues = read(0), engineers = read(1);
  return {
    venues: (venues ?? []).map((row, index) => mapIntroVenue(row, index, supabaseUrl)).filter((v): v is IntroVenue => v !== null),
    engineers: (engineers ?? []).map((row, index) => mapIntroEngineer(row, index, supabaseUrl)).filter((e): e is IntroEngineer => e !== null),
    venuesAvailable: venues !== null, engineersAvailable: engineers !== null,
  };
}

export async function getIntroData(): Promise<IntroData> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return unavailable();
  try {
    return await loadIntroData(publicDataClient(url, key), url);
  } catch {
    return unavailable();
  }
}

export async function getIntroVenueSpecs(ids: string[]): Promise<Record<string, IntroVenueSpecs> | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  try {
    const { data, error } = await publicDataClient(url, key).from('venues')
      .select('id,last_checked_at,venue_staff(sound_engineer_included,house_engineer_available,external_engineer_allowed),audio_systems(foh_console,main_pa,monitor_system,wired_mics,wireless_mics,di_boxes),venue_equipment(category,raw_description),sources(source_type)')
      .in('id', ids)
      .abortSignal(AbortSignal.timeout(6000));
    if (error || !data) return null;
    return Object.fromEntries(rows(data).map(row => [text(row.id), mapIntroVenueSpecs(row)]));
  } catch {
    return null;
  }
}
