import { PublicDataLanguage } from "@/components/public-data-language";
import { localizedMetadata } from "@/lib/localized-metadata";
import type { Metadata } from 'next';
import { SiteFooter, SiteHeader } from '@/components/site-chrome';
import { FavoritesList } from '@/components/favorites-list';
import { getVenueSummaries } from '@/lib/venue-data';
import { getEngineers } from '@/lib/engineer-data';
import { toEngineerDirectoryEntry } from '@/lib/engineer-directory-entry';
import '../../engineer-directory.css';

export const dynamic = 'force-dynamic';
const pageMetadata: Metadata = { title: '찜한 목록 | MATRIX', robots: { index: false, follow: false } };

export default async function FavoritesPage() {
  const [venues, engineers] = await Promise.all([getVenueSummaries(), getEngineers()]);
  const entries = engineers.map(toEngineerDirectoryEntry);
  const venueLabels = venues.map(venue => [venue.name, venue.type, venue.area, venue.neighborhood, venue.audio.console]);
  const engineerLabels = entries.map(engineer => [engineer.displayName, engineer.roles, engineer.region, engineer.headline, engineer.services]);
  return <div className="favorites-page"><SiteHeader /><PublicDataLanguage data={[venueLabels, engineerLabels]}><FavoritesList venues={venues} engineers={entries} year={new Date().getFullYear()} /></PublicDataLanguage><SiteFooter /></div>;
}

export async function generateMetadata(): Promise<Metadata> { return localizedMetadata(pageMetadata); }
