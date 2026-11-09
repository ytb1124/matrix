import { localizedMetadata } from "@/lib/localized-metadata";
import type { Metadata } from "next";
import { MemberProfileForm } from "@/components/member-profile-form";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { safeAuthNext } from "@/lib/account-auth";
import "./member.css";
const pageMetadata: Metadata = { title: "내 회원 정보 | MATRIX", robots: { index: false, follow: false } };
export default async function AccountPage({ searchParams }: { searchParams: Promise<{ next?: string | string[]; setup?: string | string[] }> }) {
  const params = await searchParams;
  const setup = params.setup === "1";
  return <div className="matrix-page"><SiteHeader /><main className="mp-shell"><header><p>MATRIX ACCOUNT</p><h1>{setup ? "반가워요, 어떤 공연을 만드세요?" : "내 회원 정보"}</h1><span>{setup ? "닉네임과 활동 분야를 설정하고 MATRIX를 시작하세요." : "나를 소개하는 정보와 카카오톡 수신동의를 관리하세요."}</span></header><MemberProfileForm next={safeAuthNext(typeof params.next === "string" ? params.next : "/")} setup={setup} /></main><SiteFooter /></div>;
}

export async function generateMetadata(): Promise<Metadata> { return localizedMetadata(pageMetadata); }
