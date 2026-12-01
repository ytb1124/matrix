import type { ReactNode } from "react";
import { Search } from "lucide-react";
import { SiteHeader } from "@/components/site-chrome";

export function MarketplaceHeader({ active, children }: {
  active: "venues" | "engineers" | "resources" | "toolkit" | "admin";
  children?: ReactNode;
}) {
  return <SiteHeader active={active} search={children ?? (
    <form className="market-search" role="search" action="/venues" method="get">
      <Search aria-hidden="true" />
      <input name="q" aria-label="공연장 검색" placeholder="공연장명, 지역 또는 역으로 검색" />
    </form>
  )} />;
}
