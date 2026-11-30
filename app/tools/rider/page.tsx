import { localizedMetadata } from "@/lib/localized-metadata";
import { MarketplaceHeader } from "@/components/marketplace/header";
import { SiteFooter } from "@/components/site-chrome";
import { RiderLibrary } from "@/components/rider-library";
import "./workspace.css";

const pageMetadata = { title: "라이더 작업실 | MATRIX", description: "Ridermaker 무대도, 연주자별 장비 요청, 인풋 리스트를 한 부의 공연 라이더로 만드세요." };

export async function generateMetadata() { return localizedMetadata(pageMetadata); }

export default async function RiderPage({ searchParams }: { searchParams: Promise<{ venue?: string }> }) {
  const { venue } = await searchParams;
  return <div className="market-page"><MarketplaceHeader active="toolkit" />
    <RiderLibrary venue={typeof venue === "string" ? venue.slice(0,200) : ""} /><SiteFooter /></div>;
}
