import { localizedMetadata } from "@/lib/localized-metadata";
import type { Metadata } from "next";
import { ResourceDirectory } from "@/components/resource-directory";
import { SiteFooter } from "@/components/site-chrome";

const pageMetadata: Metadata = {
  title: "Audio Toolkit | MATRIX",
  description: "MATRIX 제작 도구와 라이더 작성, 음향 측정, 공연·예배 운영에 쓰는 외부 도구 모음.",
};

export default async function ToolkitPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const { q } = await searchParams;
  return (
    <div className="market-page resources-page">
      <ResourceDirectory kind="toolkit" search={q} />
      <SiteFooter />
    </div>
  );
}

export async function generateMetadata(): Promise<Metadata> { return localizedMetadata(pageMetadata); }
