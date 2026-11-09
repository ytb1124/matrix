import type { ReactNode } from "react";
import { Search } from "lucide-react";
import { SiteBrand, SiteNav } from "@/components/site-chrome";

export function MarketplaceHeader({ active, children }: {
  active: "venues" | "engineers" | "resources" | "toolkit";
  children?: ReactNode;
}) {
  return <header className="market-header">
    <div className="market-header-inner">
      <SiteBrand />
      {children ?? <form className="market-search" role="search" action="/venues" method="get">
        <Search aria-hidden="true" />
        <input name="q" aria-label="공연장 검색" placeholder="공연장명, 지역 또는 역으로 검색" />
      </form>}
      <SiteNav active={active} />
    </div>
  </header>;
}
