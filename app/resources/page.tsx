import { localizedMetadata } from "@/lib/localized-metadata";
import type { Metadata } from "next";
import { ResourceDirectory } from "@/components/resource-directory";
import { SiteFooter } from "@/components/site-chrome";

const pageMetadata: Metadata = {
  title: "추천 사이트 | MATRIX",
  description: "공개 단가가 있는 밴드 악기 렌탈, 홍대 공연 리허설·대형 합주실, 음악 칼럼과 음향 자료를 모았습니다.",
};

export default async function ResourcesPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const { q } = await searchParams;
  return (
    <div className="market-page resources-page">
      <ResourceDirectory kind="resources" search={q} />
      <SiteFooter />
    </div>
  );
}

export async function generateMetadata(): Promise<Metadata> { return localizedMetadata(pageMetadata); }
