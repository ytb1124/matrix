import { PublicDataLanguage } from "@/components/public-data-language";
import { localizedMetadata } from "@/lib/localized-metadata";
import { notFound } from "next/navigation";
import { PrivateRiderEditor } from "@/components/private-rider-editor";
import { MarketplaceHeader } from "@/components/marketplace/header";
import { SiteFooter } from "@/components/site-chrome";
import { getVenues } from "@/lib/venue-data";
import "../rider.css";
import "../workspace.css";

export const dynamic = "force-dynamic";
const pageMetadata = { title: "공연 라이더 | MATRIX", robots: { index: false, follow: false }, referrer: "no-referrer" } as const;

export async function generateMetadata() { return localizedMetadata(pageMetadata); }

export default async function RiderFilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id)) notFound();
  const venues = (await getVenues()).map(({ slug, name, audio, backline, stageSize, updatedAt }) => ({ slug, name, audio, backline, stageSize, updatedAt }));
  return <div className="market-page rider-page"><MarketplaceHeader active="toolkit" />
    <PublicDataLanguage data={venues}><PrivateRiderEditor key={id} id={id} venues={venues} /></PublicDataLanguage><SiteFooter /></div>;
}
