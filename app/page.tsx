import { localizedMetadata } from "@/lib/localized-metadata";
import type { Metadata } from "next";
import AboutPageContent from "@/app/about/page";

export const dynamic = "force-dynamic";

const pageMetadata: Metadata = {
  title: "MATRIX | 서울 공연장 대관 정보·엔지니어 찾기",
  description:
    "서울 공연장의 대관료, 수용 인원, 음향·조명 장비를 비교하고 공연 엔지니어를 찾아보세요. 동아방송예술대학교 음향제작학과 학생 네 명이 시작한 비영리 프로젝트입니다.",
  verification: { other: { "naver-site-verification": "a8c1711dbc421fb9c62a0da161598f7a87c6f41c" } },
};

export default function Home() {
  return <AboutPageContent />;
}

export async function generateMetadata(): Promise<Metadata> { return localizedMetadata(pageMetadata); }
