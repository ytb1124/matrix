import { equipmentFileUrl } from "@/lib/equipment-files";
import { publicDataClient } from "./public-data-cache";
import { normalizeVenueCategory, venues as fallbackVenues, type Engineer, type Venue, type VenueSource } from "@/lib/venues";

type Row = Record<string, unknown>;

function bool(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

function first<T>(value: T[] | T | null | undefined): T | null {
  return Array.isArray(value) ? (value[0] ?? null) : (value ?? null);
}

function numberOrNull(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) return Number(value);
  return null;
}

function sourceType(value: unknown): VenueSource["type"] {
  return ["official", "mule", "phone", "social", "on_site", "other"].includes(String(value)) ? String(value) as VenueSource["type"] : "other";
}

function sourceVerification(value: unknown): VenueSource["verificationStatus"] {
  return ["official", "online_post", "direct", "unknown"].includes(String(value)) ? String(value) as VenueSource["verificationStatus"] : "unknown";
}

function imageUrl(value: unknown, storagePath: unknown, supabaseUrl: string): string | null {
  const raw = typeof value === "string" ? value.trim() : "";
  const path = typeof storagePath === "string" ? storagePath.trim() : "";
  if (!raw && !path) return null;
  if (raw.startsWith("http://") || raw.startsWith("https://")) {
    try {
      const parsed = new URL(raw);
      if (parsed.pathname.startsWith("/storage/v1/object/")) {
        return `${supabaseUrl.replace(/\/$/, "")}${parsed.pathname}${parsed.search}`;
      }
    } catch {
      return raw;
    }
    return raw;
  }
  if (!path) return null;
  return `${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/public/venue-images/${path.split("/").map(encodeURIComponent).join("/")}`;
}

function engineerImageUrl(value: unknown, storagePath: unknown, supabaseUrl: string): string | null {
  const raw = typeof value === "string" ? value.trim() : "";
  const path = typeof storagePath === "string" ? storagePath.trim() : "";
  if (raw.startsWith("http://") || raw.startsWith("https://")) return raw;
  if (!path || !supabaseUrl) return null;
  return `${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/public/engineer-images/${path.split("/").map(encodeURIComponent).join("/")}`;
}

function mapEngineer(row: Row, supabaseUrl: string): Engineer {
  return {
    id: String(row.id), slug: String(row.slug), displayName: String(row.display_name ?? ""),
    profileImageUrl: engineerImageUrl(row.profile_image_url, row.profile_image_storage_path, supabaseUrl),
    roles: Array.isArray(row.roles) ? row.roles.map(String) : [], activityAreas: Array.isArray(row.activity_areas) ? row.activity_areas.map(String) : [], specialties: Array.isArray(row.specialties) ? row.specialties.map(String) : [],
    bio: row.bio ? String(row.bio) : null, contactUrl: row.contact_url ? String(row.contact_url) : null, snsUrl: row.sns_url ? String(row.sns_url) : null, portfolioUrl: row.portfolio_url ? String(row.portfolio_url) : null, isPublic: row.is_public === true, venues: [],
  };
}

function mapRow(row: Row, supabaseUrl: string): Venue {
  const staff = (first(row.venue_staff as Row[] | Row) ?? {}) as Row;
  const audio = (first(row.audio_systems as Row[] | Row) ?? {}) as Row;
  const facilities = (first(row.venue_facilities as Row[] | Row) ?? {}) as Row;
  const images = Array.isArray(row.venue_images) ? (row.venue_images as Row[]).sort((a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0) || String(a.created_at ?? "").localeCompare(String(b.created_at ?? ""))) : [];
  const equipmentAttachments = Array.isArray(row.venue_equipment_attachments) ? (row.venue_equipment_attachments as Row[]).sort((a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0) || String(a.created_at ?? "").localeCompare(String(b.created_at ?? ""))) : [];
  const rates = Array.isArray(row.rental_rates) ? row.rental_rates as Row[] : [];
  const equipment = Array.isArray(row.venue_equipment) ? row.venue_equipment as Row[] : [];
  const sources = Array.isArray(row.sources) ? row.sources as Row[] : [];
  const sourceRows: VenueSource[] = sources.map((source) => ({
    type: sourceType(source.source_type ?? source.kind), url: source.source_url ? String(source.source_url) : source.url ? String(source.url) : null,
    title: source.source_title ? String(source.source_title) : null, postedAt: source.source_posted_at ? String(source.source_posted_at) : source.posted_at ? String(source.posted_at) : null,
    checkedAt: source.checked_at ? String(source.checked_at) : null, verificationStatus: sourceVerification(source.verification_status),
  }));
  const engineerLinks = Array.isArray(row.engineer_venues) ? row.engineer_venues as Row[] : [];
  const engineers = engineerLinks.map((link) => {
    const engineer = (link.engineer ?? {}) as Row;
    return { ...mapEngineer(engineer, supabaseUrl), venues: [] };
  }).filter((engineer) => engineer.id && engineer.displayName);
  const weekdayRates = rates.filter((rate) => ["weekday", "friday", "hourly"].includes(String(rate.day_type)));
  const weekendRates = rates.filter((rate) => ["saturday", "sunday", "holiday"].includes(String(rate.day_type)));
  const rateText = (items: Row[]) => items.map((item) => item.raw_text).filter(Boolean).join(" · ") || null;
  const minRate = (items: Row[]) => {
    const numbers = items.map((item) => numberOrNull(item.price_krw)).filter((value): value is number => value !== null);
    return numbers.length ? Math.min(...numbers) : null;
  };
  const byCategory = (category: string) => equipment.filter((item) => item.category === category).map((item) => item.raw_description).filter(Boolean).join("\n") || null;
  const includedByCategory = (category: string) => {
    const values = equipment.filter((item) => item.category === category).map((item) => item.included);
    return values.length && values.some((value) => typeof value === "boolean") ? values.some((value) => value === true) : null;
  };
  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    type: normalizeVenueCategory(row.venue_type, row.name),
    district: String(row.district ?? ""),
    neighborhood: row.neighborhood ? String(row.neighborhood) : null,
    area: String(row.area_label ?? "기타"),
    address: String(row.address_display ?? ""),
    nearestStation: String(row.nearest_station ?? ""),
    contact: String(row.phone ?? row.contact ?? ""),
    officialUrl: String(row.official_url ?? ""),
    sourceUrl: String(sourceRows.find((source) => source.type === "mule")?.url ?? sourceRows.find((source) => source.type === "official")?.url ?? ""),
    status: String(row.active_status ?? "운영 상태 확인 필요"),
    capacity: numberOrNull(row.capacity_people),
    seatedCapacity: numberOrNull(row.seated_capacity), standingCapacity: numberOrNull(row.standing_capacity),
    images: images.map((image) => imageUrl(image.public_url, image.storage_path, supabaseUrl)).filter((value): value is string => Boolean(value)),
    equipmentAttachments: equipmentAttachments.map((item) => ({
      id: String(item.id),
      fileUrl: equipmentFileUrl(typeof item.storage_path === "string" ? item.storage_path : null, String(item.public_url ?? "")),
      fileName: String(item.file_name ?? "음향장비 자료"),
      fileType: item.file_type === "pdf" ? "pdf" as const : "image" as const,
      mimeType: item.mime_type ? String(item.mime_type) : null,
      sortOrder: Number(item.sort_order ?? 0),
    })).filter((item) => item.fileUrl),
    stageSize: row.stage_size ? String(row.stage_size) : null,
    editorComment: {
      performance: row.editor_performance ? String(row.editor_performance) : null,
      stageAndFlow: row.editor_stage_flow ? String(row.editor_stage_flow) : null,
      operations: row.editor_operations ? String(row.editor_operations) : null,
      externalEngineer: row.editor_external_engineer ? String(row.editor_external_engineer) : null,
      suitableFor: row.editor_suitable_for ? String(row.editor_suitable_for) : null,
    },
    stageWidthM: numberOrNull(row.stage_width_m), stageDepthM: numberOrNull(row.stage_depth_m), stageHeightM: numberOrNull(row.stage_height_m), ceilingHeightM: numberOrNull(row.ceiling_height_m),
    fohPosition: row.foh_position ? String(row.foh_position) : null, videoEquipment: row.video_equipment ? String(row.video_equipment) : null, projectionScreen: row.projection_screen ? String(row.projection_screen) : null,
    prices: {
      weekday: rateText(weekdayRates), weekend: rateText(weekendRates),
      weekdayMin: minRate(weekdayRates), weekendMin: minRate(weekendRates),
      fridayMin: minRate(rates.filter((rate) => rate.day_type === "friday")),
      saturdayMin: minRate(rates.filter((rate) => rate.day_type === "saturday")),
      sundayMin: minRate(rates.filter((rate) => rate.day_type === "sunday")),
      rentalHours: row.rental_hours ? String(row.rental_hours) : null,
      taxIncluded: bool(row.tax_included), notes: row.price_notes ? String(row.price_notes) : null,
    },
    staff: {
      soundEngineer: bool(staff.sound_engineer_included), monitorEngineer: bool(staff.monitor_engineer_included),
      houseEngineerAvailable: bool(staff.house_engineer_available), externalEngineerAllowed: bool(staff.external_engineer_allowed),
      lightingOperator: bool(staff.lighting_operator_included), stageStaff: bool(staff.stage_staff_included),
      includedNotes: staff.included_notes ? String(staff.included_notes) : null,
      extraFee: staff.raw_extra_fee ? String(staff.raw_extra_fee) : null,
      notes: staff.notes ? String(staff.notes) : null,
    },
    audio: {
      console: audio.foh_console ? String(audio.foh_console) : null,
      mainPa: audio.main_pa ? String(audio.main_pa) : null,
      monitor: audio.monitor_system ? String(audio.monitor_system) : null,
      wiredMic: audio.wired_mics ? String(audio.wired_mics) : null,
      wirelessMic: audio.wireless_mics ? String(audio.wireless_mics) : null,
      diBox: audio.di_boxes ? String(audio.di_boxes) : null,
    },
    backline: {
      drums: byCategory("drums"), drumsIncluded: includedByCategory("drums"), guitarAmp: byCategory("guitar_amp"), guitarAmpIncluded: includedByCategory("guitar_amp"), bassAmp: byCategory("bass_amp"), bassAmpIncluded: includedByCategory("bass_amp"),
      keyboard: byCategory("keyboard"), keyboardIncluded: includedByCategory("keyboard"), notes: byCategory("backline_notes"),
    },
    facilities: {
      parking: bool(facilities.parking), waitingRoom: bool(facilities.waiting_room), accessibility: bool(facilities.accessible),
      elevator: bool(facilities.elevator), easyLoadIn: bool(facilities.easy_load_in),
    },
    lighting: {
      fixtures: byCategory("lighting_fixture"), movingLights: byCategory("moving_light"),
      followSpot: byCategory("follow_spot"), console: byCategory("lighting_console"), notes: byCategory("lighting_notes"),
    },
    latitude: numberOrNull(row.latitude), longitude: numberOrNull(row.longitude),
    locationVerified: row.location_verified === true,
    geocodedAt: row.geocoded_at ? String(row.geocoded_at) : null,
    lastCheckedAt: row.last_checked_at ? String(row.last_checked_at) : null,
    verificationStatus: ["verified", "needs_review"].includes(String(row.verification_status)) ? String(row.verification_status) as "verified" | "needs_review" : "unverified",
    registrationStatus: ["registered", "not_registered", "unknown", "verification_pending"].includes(String(row.registration_status)) ? String(row.registration_status) as Venue["registrationStatus"] : "unknown",
    registrationSource: row.registration_source ? String(row.registration_source) : null, registrationCheckedAt: row.registration_checked_at ? String(row.registration_checked_at) : null, registrationNote: row.registration_note ? String(row.registration_note) : null,
    updatedAt: row.updated_at ? String(row.updated_at) : null,
    sources: sourceRows, engineers,
    accent: "charcoal",
  } as Venue;
}

const venueColumns = "*, venue_staff(*), audio_systems(*), venue_facilities(*), rental_rates(*), venue_equipment(*), venue_images(*), venue_equipment_attachments(*), sources(*), engineer_venues(engineer:engineers(*))";
const venueSummaryColumns = [
  "id,slug,name,venue_type,district,neighborhood,area_label,address_display,nearest_station",
  "capacity_people,seated_capacity,standing_capacity,latitude,longitude,location_verified,registration_status,updated_at",
  "rental_hours,tax_included,price_notes",
  "venue_staff(sound_engineer_included,house_engineer_available),audio_systems(foh_console,main_pa)",
  "venue_facilities(parking,waiting_room,easy_load_in),rental_rates(day_type,price_krw,raw_text)",
  "venue_equipment(category,raw_description),venue_images(public_url,storage_path)",
].join(",");

async function loadVenues(summary: boolean): Promise<Venue[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    if (process.env.NODE_ENV !== "production") console.warn("MATRIX: NEXT_PUBLIC_SUPABASE_URL 또는 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY가 없어 로컬 조사 데이터로 표시합니다.");
    return fallbackVenues;
  }
  try {
    const supabase = publicDataClient(url, key);
    const query = supabase.from("venues").select(summary ? venueSummaryColumns : venueColumns).order("name");
    if (summary) {
      query.order("sort_order", { referencedTable: "venue_images" })
        .order("created_at", { referencedTable: "venue_images" })
        .limit(1, { referencedTable: "venue_images" })
        .in("venue_equipment.category", ["drums", "guitar_amp", "bass_amp"]);
    }
    const { data, error } = await query;
    if (error || !data?.length) {
      if (process.env.NODE_ENV !== "production") console.error("MATRIX: Supabase 공연장 조회 실패", error?.message ?? "데이터 없음");
      return fallbackVenues;
    }
    return data.map((row) => mapRow(row as Row, url));
  } catch (error) {
    if (process.env.NODE_ENV !== "production") console.error("MATRIX: Supabase 연결 실패", error);
    return fallbackVenues;
  }
}

export function getVenues(): Promise<Venue[]> {
  return loadVenues(false);
}

export type VenueSummary = Pick<Venue,
  "id" | "slug" | "name" | "type" | "area" | "neighborhood" | "address" | "nearestStation" |
  "capacity" | "seatedCapacity" | "standingCapacity" | "images" | "accent" | "updatedAt" |
  "latitude" | "longitude" | "locationVerified" | "registrationStatus"
> & {
  prices: Pick<Venue["prices"], "weekday" | "weekdayMin" | "weekendMin" | "fridayMin" | "saturdayMin" | "sundayMin"> & Partial<Pick<Venue["prices"], "weekend" | "rentalHours" | "taxIncluded" | "notes">>;
  staff: Pick<Venue["staff"], "soundEngineer" | "houseEngineerAvailable">;
  audio: Pick<Venue["audio"], "console" | "mainPa">;
  backline: Pick<Venue["backline"], "drums" | "guitarAmp" | "bassAmp">;
  facilities: Pick<Venue["facilities"], "parking" | "waitingRoom" | "easyLoadIn">;
};

export async function getVenueSummaries(): Promise<VenueSummary[]> {
  return (await loadVenues(true)).map(({
    id, slug, name, type, area, neighborhood, address, nearestStation, capacity,
    seatedCapacity, standingCapacity, images, accent, updatedAt, latitude,
    longitude, locationVerified, registrationStatus, prices, staff, audio, backline, facilities,
  }) => ({
    id, slug, name, type, area, neighborhood, address, nearestStation, capacity,
    seatedCapacity, standingCapacity, images: images?.slice(0, 1), accent, updatedAt,
    latitude, longitude, locationVerified, registrationStatus,
    prices: {
      weekday: prices.weekday, weekdayMin: prices.weekdayMin, weekendMin: prices.weekendMin,
      fridayMin: prices.fridayMin, saturdayMin: prices.saturdayMin, sundayMin: prices.sundayMin,
      weekend: prices.weekend, rentalHours: prices.rentalHours, taxIncluded: prices.taxIncluded, notes: prices.notes,
    },
    staff: { soundEngineer: staff.soundEngineer, houseEngineerAvailable: staff.houseEngineerAvailable },
    audio: { console: audio.console, mainPa: audio.mainPa },
    backline: { drums: backline.drums, guitarAmp: backline.guitarAmp, bassAmp: backline.bassAmp },
    facilities: { parking: facilities.parking, waitingRoom: facilities.waitingRoom, easyLoadIn: facilities.easyLoadIn },
  }));
}

export async function getVenueBySlug(slug: string): Promise<Venue | undefined> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return fallbackVenues.find((venue) => venue.slug === slug);
  try {
    const { data, error } = await publicDataClient(url, key).from("venues")
      .select(venueColumns).eq("slug", slug).limit(1);
    if (error) return fallbackVenues.find((venue) => venue.slug === slug);
    return data?.[0] ? mapRow(data[0] as Row, url) : undefined;
  } catch {
    return fallbackVenues.find((venue) => venue.slug === slug);
  }
}

export function getPublicSupabaseConfig() {
  return {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
  };
}
