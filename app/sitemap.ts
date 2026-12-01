import type { MetadataRoute } from "next";
import { getPublicEngineerDirectory } from "@/lib/engineer-data";
import { engineerHomepagePath } from "@/lib/engineer-profile";
import { localizedHref } from "@/lib/i18n";
import { getVenueSummaries } from "@/lib/venue-data";

export const dynamic = "force-dynamic";

const origin = "https://stagematrix.site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [venues, engineers] = await Promise.all([getVenueSummaries(), getPublicEngineerDirectory()]);
  const paths = new Set(["/", "/venues", "/engineers", "/toolkit", "/resources"]);

  for (const venue of venues) {
    if (venue.slug) paths.add(`/venues/${encodeURIComponent(venue.slug)}`);
  }
  for (const engineer of engineers ?? []) {
    if (engineer.slug) paths.add(`/engineers/${encodeURIComponent(engineer.slug)}`);
    if (engineer.homepageSlug) paths.add(engineerHomepagePath(engineer.homepageSlug));
  }

  return [...paths].flatMap((path) => [
    { url: new URL(path, origin).href },
    { url: new URL(localizedHref(path, "en"), origin).href },
  ]);
}
