import { translationsForPublicData } from "@/lib/translation-service";
import { localizedMetadata, requestLanguage } from "@/lib/localized-metadata";
import type { Metadata } from "next";
import { MatrixIntro } from "@/components/matrix-intro";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import styles from "./page.module.css";
import { getIntroData } from "@/lib/intro-data";
import { ResourcePreview } from "@/components/resource-directory";
import imageManifest from "virtual:public-venue-images";

export const dynamic = "force-dynamic";

const pageMetadata: Metadata = {
  title: "서비스 소개 | MATRIX 공연장 정보 비영리 플랫폼",
  description:
    "공연을 준비하는 엔지니어와 아티스트를 위해. 동아방송예술대학교 음향제작학과 학생 네 명이 시작한 비영리 프로젝트 MATRIX입니다.",
};

export default async function AboutPage() {
  const { locale } = await requestLanguage();
  const data = getIntroData().then(async data => ({
    translations: locale === "en" ? await translationsForPublicData(data) : undefined,
    ...data,
    venues: data.venues.map(venue => {
      const variants = imageManifest[venue.imageUrls[0]];
      // Every listed photo is sent to the browser; the rest are only fallbacks.
      if (!variants?.length) return { ...venue, imageUrls: venue.imageUrls.slice(0, 2) };
      return {
        ...venue,
        imageUrls: venue.imageUrls.slice(0, 1),
        thumbnailUrl: variants[0].src,
        coverUrl: (variants.find(image => image.width >= 480) ?? variants.at(-1))?.src,
      };
    }),
  }));
  return (
    <div className={`matrix-page about-page ${styles.page}`}>
      <SiteHeader active="about" />
      <MatrixIntro data={data} />
      <div className={styles.closing}>
        <ResourcePreview />
        <SiteFooter />
      </div>
    </div>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  // The home page renders this same content at the canonical address.
  return localizedMetadata(pageMetadata, undefined, "/");
}
