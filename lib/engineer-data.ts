import { publicDataClient } from "./public-data-cache";
import { cache } from "react";
import { type Engineer } from "@/lib/venues";
import { profileLinks, profileRegion, profileSkills, normalizeCertifications, normalizeCredits } from "@/lib/engineer-profile";
import { normalizeServices, normalizeCareer } from "@/lib/engineer-services";

type Row = Record<string, unknown>;

function asTextArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map(String).filter(Boolean) : [];
}

function engineerImageUrl(value: unknown, storagePath: unknown, supabaseUrl: string): string | null {
  const raw = typeof value === "string" ? value.trim() : "";
  const path = typeof storagePath === "string" ? storagePath.trim() : "";
  if (raw.startsWith("http://") || raw.startsWith("https://")) return raw;
  if (!path || !supabaseUrl) return null;
  return `${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/public/engineer-images/${path.split("/").map(encodeURIComponent).join("/")}`;
}

function mapEngineer(row: Row, supabaseUrl: string): Engineer {
  const links = Array.isArray(row.engineer_venues) ? row.engineer_venues as Row[] : [];
  return {
    id: String(row.id),
    ownerManaged: typeof row.user_id === "string" && Boolean(row.user_id),
    slug: String(row.slug),
    homepageSlug: (row.engineer_homepage_addresses as { slug?: string } | null)?.slug,
    displayName: String(row.display_name ?? ""),
    profileImageUrl: engineerImageUrl(row.profile_image_url, row.profile_image_storage_path, supabaseUrl),
    roles: asTextArray(row.roles),
    activityAreas: asTextArray(row.activity_areas),
    specialties: asTextArray(row.specialties),
    bio: row.bio ? String(row.bio) : null,
    contactUrl: row.contact_url ? String(row.contact_url) : null,
    snsUrl: row.sns_url ? String(row.sns_url) : null,
    portfolioUrl: row.portfolio_url ? String(row.portfolio_url) : null,
    isPublic: row.is_public === true,
    headline: row.headline ? String(row.headline) : null,
    region: profileRegion(row),
    careerStartYear: typeof row.career_start_year === "number" ? row.career_start_year : null,
    genres: asTextArray(row.genres),
    skills: profileSkills(row),
    equipment: Array.isArray(row.equipment) ? row.equipment as Engineer["equipment"] : [],
    credits: normalizeCredits(row.credits),
    venueExperiences: Array.isArray(row.venue_experiences) ? row.venue_experiences as Engineer["venueExperiences"] : [],
    links: profileLinks(row),
    certifications: normalizeCertifications(row.certifications),
    updatedAt: row.updated_at ? String(row.updated_at) : null,
    services: normalizeServices(row.services), careerHistory: normalizeCareer(row.career_history),
    venues: links.map((link) => {
      const venue = (link.venue ?? {}) as Row;
      return { slug: String(venue.slug ?? ""), name: String(venue.name ?? ""), experienceNote: link.experience_note ? String(link.experience_note) : null };
    }).filter((venue) => venue.slug && venue.name),
  };
}

const ENGINEER_LOOKUP_TIMEOUT_MS = 5_000;

type EngineerLookup = { column: "id" | "slug" | "engineer_homepage_addresses.slug"; value: string };

async function readPublicEngineers(lookup?: EngineerLookup): Promise<Engineer[] | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const supabase = publicDataClient(url, key, !lookup);
    const read = async () => {
      const addresses = lookup?.column === "engineer_homepage_addresses.slug"
        ? "engineer_homepage_addresses!inner(slug)" : "engineer_homepage_addresses(slug)";
      const query = supabase.from("engineers").select(`*, ${addresses}, engineer_venues(venue:venues(slug,name), experience_note)`)
        .eq("status", "approved").eq("is_public", true).eq("consent_confirmed", true).order("display_name").abortSignal(controller.signal);
      const { data, error } = await (lookup ? query.eq(lookup.column, lookup.value).limit(1) : query);
      return error || !data ? null : data.map((row) => mapEngineer(row as Row, url));
    };
    // Cap the whole lookup, including cache and response reads, even if a
    // dependency doesn't react to the fetch signal.
    return await Promise.race([read(), new Promise<null>((resolve) => {
      timer = setTimeout(() => { controller.abort(); resolve(null); }, ENGINEER_LOOKUP_TIMEOUT_MS);
    })]);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function getPublicEngineerDirectory(): Promise<Engineer[] | null> {
  return readPublicEngineers();
}

export async function getEngineers(): Promise<Engineer[]> {
  return (await getPublicEngineerDirectory()) ?? [];
}

function decodeEngineerSlug(slug: string): string {
  try {
    return decodeURIComponent(slug);
  } catch {
    return slug;
  }
}

export const getEngineerBySlug = cache(async (slug: string): Promise<Engineer | undefined> => {
  const decoded = decodeEngineerSlug(slug);
  const exact = await readPublicEngineers({ column: "slug", value: decoded });
  if (!exact || exact.length) return exact?.[0];
  const normalizedSlug = decoded.trim().toLocaleLowerCase("en-US");
  const legacy = (await getEngineers()).find(
    (engineer) => engineer.slug.trim().toLocaleLowerCase("en-US") === normalizedSlug,
  );
  return legacy ? (await readPublicEngineers({ column: "id", value: legacy.id }))?.[0] : undefined;
});

export const getEngineerByHomepageSlug = cache(async (slug: string) => {
  const decodedSlug = decodeEngineerSlug(slug);
  if (!/^[a-z0-9가-힣]+(?:-[a-z0-9가-힣]+)*$/.test(decodedSlug)) return undefined;
  const engineer = (await readPublicEngineers({ column: "engineer_homepage_addresses.slug", value: decodedSlug }))?.[0];
  return engineer?.homepageSlug ? { ...engineer, homepageSlug: engineer.homepageSlug } : undefined;
});

export function mapEngineerRow(row: Row): Engineer { return mapEngineer(row, process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""); }
