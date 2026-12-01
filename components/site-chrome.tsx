/* eslint-disable @next/next/no-html-link-for-pages, @next/next/no-img-element */
import type { ReactNode } from "react";
import { SiteAccountMenu } from "@/components/site-account-menu";
import { MobileSiteMenu } from "@/components/mobile-site-menu";
import { LanguageSwitch } from "@/components/language-provider";

type ActivePage = "about" | "venues" | "engineers" | "resources" | "toolkit" | "admin";

export function SiteBrand() {
  return <a href="/" className="site-brand" aria-label="MATRIX 홈"><img src="/matrix-logo.png" alt="" width="32" height="32" /><b>MATRIX</b></a>;
}

export function SiteNav({ active }: { active?: ActivePage }) {
  return (
    <nav className="site-nav" aria-label="주요 메뉴">
      <a href="/venues" className={`site-page-link${active === "venues" ? " active" : ''}`} aria-current={active === "venues" ? "page" : undefined}>공연장 찾기</a>
      <a href="/engineers" className={`site-page-link${active === "engineers" ? " active" : ''}`} aria-current={active === "engineers" ? "page" : undefined}>엔지니어 찾기</a>
      <a href="/toolkit" className={`site-page-link${active === "toolkit" ? " active" : ''}`} aria-current={active === "toolkit" ? "page" : undefined}>Audio Toolkit</a>
      <a href="/resources" className={`site-page-link${active === "resources" ? " active" : ''}`} aria-current={active === "resources" ? "page" : undefined}>추천 사이트</a>
      <SiteAccountMenu />
      <MobileSiteMenu />
      <LanguageSwitch />
    </nav>
  );
}

export function SiteHeader({
  search,
  active,
}: {
  search?: ReactNode;
  active?: ActivePage;
}) {
  const header = (
    <header className="detail-topbar">
      <div>
        <SiteBrand />
        {search}
        <SiteNav active={active} />
      </div>
    </header>
  );
  return search ? <div className="market-header">{header}</div> : header;
}

export function SiteFooter() {
  return (
    <footer className="matrix-footer">
      <strong>MATRIX</strong>
      <span>한국 공연을 준비하는 엔지니어와 아티스트를 연결합니다.</span>
      <a href="/">서비스 소개</a>
      <small>
        MATRIX는 동아방송예술대학교 음향제작학과 학생들이 산학협동프로젝트로 만든
        공연장 정보 비영리 플랫폼입니다.{" "}
        <a className="matrix-footer-email" href="mailto:contact@stagematrix.site" translate="no">contact@stagematrix.site</a>
      </small>
    </footer>
  );
}
