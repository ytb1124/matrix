import { translationsForPublicData } from "@/lib/translation-service";
import { translateText } from "@/lib/i18n";
import { PublicDataLanguage } from "@/components/public-data-language";
import { localizedMetadata, requestLanguage } from "@/lib/localized-metadata";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EngineerHomepage } from "@/components/engineer-homepage";
import { getEngineerByHomepageSlug } from "@/lib/engineer-data";
import { engineerHomepagePath } from "@/lib/engineer-profile";
import { safeProfileLink } from "@/lib/engineer-services";

type Props = { params: Promise<{ slug: string }> };
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const engineer = await getEngineerByHomepageSlug((await params).slug);
  if (!engineer) return localizedMetadata({ title: "홈페이지를 찾을 수 없습니다", robots: { index: false, follow: false } });
  const { locale, dictionary } = await requestLanguage();
  const profileDictionary = locale === "en" ? { ...dictionary, ...await translationsForPublicData(engineer) } : dictionary;
  const t = (text: string) => translateText(text, locale, profileDictionary);
  const title = `${t(engineer.displayName)} / ${engineer.roles.map(t).join(" · ") || "Sound Engineer"}`;
  const description = t(engineer.headline || engineer.bio || `${engineer.displayName}의 프로젝트, 작업 이력과 경력.`).slice(0, 180);
  const path = engineerHomepagePath(engineer.homepageSlug);
  const photo = safeProfileLink(engineer.profileImageUrl ?? "");
  const images = photo ? [{ url: photo, alt: t(`${engineer.displayName} 프로필`) }] : [];
  return localizedMetadata({
    title, description, formatDetection: { telephone: false },
    openGraph: { title, description, type: "profile", siteName: t(engineer.displayName), url: path, images },
    twitter: { card: "summary", title, description, images },
  });
}

export default async function EngineerHomepagePage({ params }: Props) {
  // Use the same anonymous, approved + public + consented source as the directory.
  // Drafts and pending revisions never enter this page or its metadata.
  const engineer = await getEngineerByHomepageSlug((await params).slug);
  if (!engineer) notFound();
  return <PublicDataLanguage data={engineer}><EngineerHomepage engineer={engineer} /></PublicDataLanguage>;
}
