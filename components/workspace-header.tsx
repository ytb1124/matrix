import { ChevronRight, Search } from "lucide-react";
import { SiteBrand, SiteNav } from "@/components/site-chrome";

export function WorkspaceHeader({ active }: { active: "engineers" | "admin" }) {
  const admin = active === "admin";
  return <>
    <header className="market-header">
      <div className="market-header-inner">
        <SiteBrand />
        <form className="market-search" role="search" action="/venues" method="get">
          <Search aria-hidden="true" />
          <input name="q" aria-label="공연장 검색" placeholder="공연장명, 지역 또는 역으로 검색" />
        </form>
        <SiteNav active={active} />
      </div>
    </header>
    {!admin && <div className="market-filter-bar workspace-subnav">
      <nav className="market-filter-scroll" aria-label={admin ? "관리자 화면 경로" : "엔지니어 등록 화면 경로"}>
        <div className="market-filter-controls">
          <a className="market-filter-more" href={admin ? "/venues" : "/engineers"}>{admin ? "공연장 찾기" : "엔지니어 찾기"}</a>
          <ChevronRight className="workspace-breadcrumb-arrow" aria-hidden="true" />
          <span className="market-filter-more workspace-current" aria-current="page">{admin ? "관리자" : "프로필 등록 · 관리"}</span>
        </div>
      </nav>
    </div>}
  </>;
}
