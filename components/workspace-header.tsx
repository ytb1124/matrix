import { ChevronRight } from "lucide-react";
import { MarketplaceHeader } from "@/components/marketplace/header";

export function WorkspaceHeader({ active }: { active: "engineers" | "admin" }) {
  const admin = active === "admin";
  return <>
    <MarketplaceHeader active={active} />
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
