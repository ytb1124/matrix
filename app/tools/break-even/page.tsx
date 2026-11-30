import { PublicDataLanguage } from "@/components/public-data-language";
import type { Metadata } from "next";
import { localizedMetadata } from "@/lib/localized-metadata";
import { getVenues } from "@/lib/venue-data";
import { parseBreakEvenState } from "@/lib/break-even";
import { BreakEvenCalculator } from "@/components/break-even-calculator";
import { MarketplaceHeader } from "@/components/marketplace/header";
import { SiteFooter } from "@/components/site-chrome";

export const dynamic = "force-dynamic";
const metadata: Metadata = {
  title: "공연 손익분기 계산기 | MATRIX",
  description: "공연장 대관료와 제작비, 티켓 가격으로 손익분기 관객 수와 예상 손익을 계산하고 공유하세요.",
};
export async function generateMetadata(): Promise<Metadata> { return localizedMetadata(metadata); }

export default async function BreakEvenPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === "string") params.set(key, value);
  }
  const venues = (await getVenues()).map(({ slug, name, capacity, seatedCapacity, standingCapacity, prices }) => ({
    slug, name, capacity, seatedCapacity, standingCapacity, prices,
  }));
  return <div className="market-page">
    <MarketplaceHeader active="toolkit" />
    <PublicDataLanguage data={venues}><BreakEvenCalculator key={params.toString()} venues={venues} initial={parseBreakEvenState(params, venues)} /></PublicDataLanguage>
    <SiteFooter />
  </div>;
}
