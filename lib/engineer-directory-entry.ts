import type { Engineer } from "./venues";

type EntryItems<Items extends unknown[] | undefined, Fields extends keyof NonNullable<Items>[number]> =
  Array<Pick<NonNullable<Items>[number], Fields>>;

export type EngineerDirectoryEntry = Pick<Engineer,
  "id" | "slug" | "displayName" | "profileImageUrl" | "roles" | "headline" | "region" | "careerStartYear" | "genres" | "skills"
> & {
  equipment?: EntryItems<Engineer["equipment"], "name">;
  credits?: EntryItems<Engineer["credits"], "artist" | "project">;
  venueExperiences?: EntryItems<Engineer["venueExperiences"], "venueName">;
  services?: EntryItems<Engineer["services"], "title" | "category" | "eventTypes" | "priceType" | "amount" | "unit">;
  careerHistory?: EntryItems<Engineer["careerHistory"], "role" | "organization">;
  certifications?: EntryItems<Engineer["certifications"], "name" | "issuer">;
  venues: EntryItems<Engineer["venues"], "name">;
};

/** Serialize only what the browser uses to render, search and filter the directory. */
export function toEngineerDirectoryEntry(engineer: Engineer): EngineerDirectoryEntry {
  const { id, slug, displayName, profileImageUrl, roles, headline, region, careerStartYear, genres, skills } = engineer;
  return {
    id, slug, displayName, profileImageUrl, roles, headline, region, careerStartYear, genres, skills,
    equipment: engineer.equipment?.map(({ name }) => ({ name })),
    credits: engineer.credits?.map(({ artist, project }) => ({ artist, project })),
    venueExperiences: engineer.venueExperiences?.map(({ venueName }) => ({ venueName })),
    services: engineer.services?.map(({ title, category, eventTypes, priceType, amount, unit }) => ({ title, category, eventTypes, priceType, amount, unit })),
    careerHistory: engineer.careerHistory?.map(({ role, organization }) => ({ role, organization })),
    certifications: engineer.certifications?.map(({ name, issuer }) => ({ name, issuer })),
    venues: engineer.venues.map(({ name }) => ({ name })),
  };
}
