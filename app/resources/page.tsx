import { localizedMetadata } from "@/lib/localized-metadata";
import type { Metadata } from "next";
import { ResourceDirectory } from "@/components/resource-directory";
import { SiteFooter } from "@/components/site-chrome";
import { MarketplaceHeader } from "@/components/marketplace/header";

const pageMetadata: Metadata = {
  title: "추천 사이트 | MATRIX",
  description: "구인구직, 중고 악기·음향장비, 음향 교육·청음 훈련과 인디 아티스트 소개까지. 공연 준비에 유용한 외부 사이트를 모았습니다.",
};

export default function ResourcesPage() {
  return (
    <div className="market-page resources-page">
      <MarketplaceHeader active="resources" />
      <ResourceDirectory />
      <SiteFooter />
    </div>
  );
}

export async function generateMetadata(): Promise<Metadata> { return localizedMetadata(pageMetadata); }
