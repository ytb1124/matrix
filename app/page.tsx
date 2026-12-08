import { localizedMetadata, requestLanguage } from "@/lib/localized-metadata";
import type { Metadata } from "next";
import AboutPageContent from "@/app/about/page";

export const dynamic = "force-dynamic";

const koreanSiteName = "스테이지매트릭스";
const englishSiteName = "MATRIX";

const website = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: koreanSiteName,
  alternateName: [englishSiteName, "StageMatrix"],
  url: "https://stagematrix.site/",
};

export default async function Home() {
  const { locale } = await requestLanguage();

  return (
    <>
      {locale === "ko" && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(website).replace(/</g, "\\u003c"),
          }}
        />
      )}
      <AboutPageContent />
    </>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await requestLanguage();
  const korean = locale === "ko";
  const title = korean
    ? "스테이지매트릭스(MATRIX) | 서울 공연장 대관·엔지니어"
    : "MATRIX | 서울 공연장 대관 정보·엔지니어 찾기";
  const description = korean
    ? "스테이지매트릭스는 서울 공연장의 대관료, 수용 인원, 음향·조명 장비를 비교하고 공연 엔지니어를 찾는 비영리 플랫폼입니다."
    : "서울 공연장의 대관료, 수용 인원, 음향·조명 장비를 비교하고 공연 엔지니어를 찾아보세요. 동아방송예술대학교 음향제작학과 학생 네 명이 시작한 비영리 프로젝트입니다.";

  return localizedMetadata({
    title,
    description,
    openGraph: { siteName: korean ? koreanSiteName : englishSiteName, title, description },
    verification: { other: { "naver-site-verification": "a8c1711dbc421fb9c62a0da161598f7a87c6f41c" } },
  });
}
