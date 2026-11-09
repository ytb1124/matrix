import { localizedMetadata } from "@/lib/localized-metadata";
import type { Metadata } from "next";
import AboutPageContent from "@/app/about/page";

export const dynamic = "force-dynamic";

const pageMetadata: Metadata = {
  title: "MATRIX | 공연장 정보 비영리 플랫폼",
  description:
    "공연을 준비하는 엔지니어와 아티스트를 위한 공연장 정보 플랫폼. 동아방송예술대학교 음향제작학과 학생 네 명이 시작한 비영리 프로젝트입니다.",
};

export default function Home() {
  return <AboutPageContent />;
}

export async function generateMetadata(): Promise<Metadata> { return localizedMetadata(pageMetadata); }
