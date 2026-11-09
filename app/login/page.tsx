import { localizedMetadata } from "@/lib/localized-metadata";
import type { Metadata } from "next";
import { AccountLogin } from "@/components/account-login";
import { SiteHeader, SiteFooter } from "@/components/site-chrome";
import { safeAuthNext } from "@/lib/account-auth";

const pageMetadata: Metadata = { title: "로그인 | MATRIX", robots: { index: false, follow: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  return <div className="matrix-page"><SiteHeader /><main className="account-shell"><p className="account-eyebrow">MATRIX ACCOUNT</p><h1>로그인</h1><p>공연을 만드는 사람들을 연결합니다.</p><AccountLogin next={safeAuthNext(typeof next === "string" ? next : null)} /></main><SiteFooter /></div>;
}

export async function generateMetadata(): Promise<Metadata> { return localizedMetadata(pageMetadata); }
