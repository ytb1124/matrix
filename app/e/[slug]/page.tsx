import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EngineerHomepage } from "@/components/engineer-homepage";
import { getEngineerBySlug } from "@/lib/engineer-data";
import { engineerHomepagePath } from "@/lib/engineer-profile";
import { safeProfileLink } from "@/lib/engineer-services";

type Props = { params: Promise<{ slug: string }> };
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const engineer = await getEngineerBySlug((await params).slug);
  if (!engineer) return { title: "홈페이지를 찾을 수 없습니다", robots: { index: false, follow: false } };
  const title = `${engineer.displayName} / ${engineer.roles.join(" · ") || "Sound Engineer"}`;
  const description = (engineer.headline || engineer.bio || `${engineer.displayName}의 프로젝트, 작업 이력과 경력.`).slice(0, 180);
  const path = engineerHomepagePath(engineer.slug);
  const photo = safeProfileLink(engineer.profileImageUrl ?? "");
  const images = photo ? [{ url: photo, alt: `${engineer.displayName} 프로필` }] : [];
  return {
    title, description, alternates: { canonical: path }, formatDetection: { telephone: false },
    openGraph: { title, description, type: "profile", siteName: engineer.displayName, url: path, images },
    twitter: { card: "summary", title, description, images },
  };
}

export default async function EngineerHomepagePage({ params }: Props) {
  // Use the same anonymous, approved + public + consented source as the directory.
  // Drafts and pending revisions never enter this page or its metadata.
  const engineer = await getEngineerBySlug((await params).slug);
  if (!engineer) notFound();
  return <EngineerHomepage engineer={engineer} />;
}
