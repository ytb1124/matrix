import { PublicDataLanguage } from "@/components/public-data-language";
import { localizedMetadata } from "@/lib/localized-metadata";
import type { Metadata } from "next";
import { MarketplaceSearchPage } from "@/components/marketplace/search-page";
import { getVenueSummaries } from "@/lib/venue-data";

export const dynamic = "force-dynamic";

const pageMetadata: Metadata = {
  title: "공연장 찾기 | MATRIX",
  description:
    "서울 공연장의 대관료, 음향 장비, 백라인과 편의시설을 검색하고 비교합니다.",
};

type SearchParams = Record<string, string | string[] | undefined>;

export default async function VenuesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const venues = await getVenueSummaries();
  const params = await searchParams;
  const initialFilters = Object.fromEntries(
    Object.entries(params).map(([key, value]) => [
      key,
      Array.isArray(value) ? (value[0] ?? "") : (value ?? ""),
    ]),
  );
  const naverMapClientId = process.env.NEXT_PUBLIC_NAVER_MAP_CLIENT_ID ?? "";
  return (
    <PublicDataLanguage data={venues}><MarketplaceSearchPage
      initialVenues={venues}
      naverMapClientId={naverMapClientId}
      initialFilters={initialFilters}
    /></PublicDataLanguage>
  );
}

export async function generateMetadata(): Promise<Metadata> { return localizedMetadata(pageMetadata); }
