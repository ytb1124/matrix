import { localizedMetadata } from "@/lib/localized-metadata";
import type { Metadata } from "next";
import { ResourceDirectory } from "@/components/resource-directory";
import { SiteFooter } from "@/components/site-chrome";
import { MarketplaceHeader } from "@/components/marketplace/header";

const pageMetadata: Metadata = {
  title: "Audio Toolkit | MATRIX",
  description: "공연을 준비하는 엔지니어를 위해 MATRIX가 만든 오디오 도구 모음.",
};

export default function ToolkitPage() {
  return (
    <div className="market-page resources-page">
      <MarketplaceHeader active="toolkit" />
      <ResourceDirectory kind="toolkit" />
      <SiteFooter />
    </div>
  );
}

export async function generateMetadata(): Promise<Metadata> { return localizedMetadata(pageMetadata); }
