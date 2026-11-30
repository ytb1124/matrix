/** Public presentation data for the introduction; no account or contact fields. */
export type Status = 'provided' | 'unknown';
export interface SpecValue {
  value?: string;
  status: Status;
  source?: string;
  checked?: string;
}
export const specKeys = ['console', 'pa', 'monitor', 'mic', 'di', 'backline', 'light', 'engineer'] as const;
export type SpecKey = (typeof specKeys)[number];
export type IntroVenueSpecs = Record<SpecKey, SpecValue>;
export const specLabels: Record<SpecKey, string> = {
  console: '콘솔', pa: '메인 PA', monitor: '모니터', mic: '마이크',
  di: 'DI', backline: '백라인', light: '조명', engineer: '엔지니어 지원',
};
export interface IntroVenue {
  id: string;
  name: string;
  href: string;
  imageUrls: string[];
  thumbnailUrl?: string;
  coverUrl?: string;
  area: string;
  capacity: number | null;
  capacityLabel: string | null;
  rental: SpecValue;
  cells: number[];
}
export interface IntroEngineer {
  id: string;
  name: string;
  href: string;
  imageUrl: string | null;
  roles: string[];
  genres: string[];
  note: string;
  cells: number[];
}
export interface IntroData {
  translations?: Record<string, string>;
  venues: IntroVenue[];
  engineers: IntroEngineer[];
  venuesAvailable: boolean;
  engineersAvailable: boolean;
}
export const roleKey = (role: string) => role.trim().replace(/\s+/g, '').toLocaleLowerCase('en-US');
export const sizeBands = [
  { key: 'all', label: '전체', test: () => true },
  { key: 's', label: '80명 이하', test: (v: IntroVenue) => v.capacity !== null && v.capacity <= 80 },
  { key: 'm', label: '81–150명', test: (v: IntroVenue) => v.capacity !== null && v.capacity > 80 && v.capacity <= 150 },
  { key: 'l', label: '151명 이상', test: (v: IntroVenue) => v.capacity !== null && v.capacity > 150 },
] as const;
