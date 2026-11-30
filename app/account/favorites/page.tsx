import { PublicDataLanguage } from "@/components/public-data-language";
import { localizedMetadata } from "@/lib/localized-metadata";
import type { Metadata } from 'next';
import { SiteFooter, SiteHeader } from '@/components/site-chrome';
import { FavoritesList } from '@/components/favorites-list';
import { getVenues } from '@/lib/venue-data';
import { getEngineers } from '@/lib/engineer-data';
import '../../engineer-directory.css';

export const dynamic = 'force-dynamic';
const pageMetadata: Metadata = { title: '찜한 목록 | MATRIX', robots: { index: false, follow: false } };

export default async function FavoritesPage() {
  const [venues, engineers] = await Promise.all([getVenues(), getEngineers()]);
  return <div className="favorites-page"><SiteHeader /><PublicDataLanguage data={[venues, engineers]}><FavoritesList venues={venues} engineers={engineers} year={new Date().getFullYear()} /></PublicDataLanguage><SiteFooter /></div>;
}

export async function generateMetadata(): Promise<Metadata> { return localizedMetadata(pageMetadata); }
