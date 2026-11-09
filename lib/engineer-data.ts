import { publicDataClient } from "./public-data-cache";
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

export async function getEngineers(): Promise<Engineer[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return [];
  try {
    const supabase = publicDataClient(url, key);
    const { data, error } = await supabase.from("engineers").select("*, engineer_venues(venue:venues(slug,name), experience_note)").eq("status", "approved").eq("is_public", true).eq("consent_confirmed", true).order("display_name");
    if (error || !data) return [];
    return data.map((row) => mapEngineer(row as Row, url));
  } catch {
    return [];
  }
}

export async function getEngineerBySlug(slug: string): Promise<Engineer | undefined> {
  let decodedSlug = slug;
  try {
    decodedSlug = decodeURIComponent(slug);
  } catch {
    // Keep the original value when a malformed escape sequence is supplied.
  }
  const normalizedSlug = decodedSlug.trim().toLocaleLowerCase("en-US");
  return (await getEngineers()).find(
    (engineer) => engineer.slug.trim().toLocaleLowerCase("en-US") === normalizedSlug,
  );
}

export function mapEngineerRow(row: Row): Engineer { return mapEngineer(row, process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""); }
