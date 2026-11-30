import { PublicDataLanguage } from "@/components/public-data-language";
import type { Metadata } from "next";
import { localizedMetadata } from "@/lib/localized-metadata";
import { notFound } from "next/navigation";
import { getEngineerBySlug, getEngineers } from "@/lib/engineer-data";
import { EngineerPublicProfile } from "@/components/engineer-public-profile";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import "../../engineer-directory.css";
import "./profile.css";
import "./profile-refine.css";

type Props = { params: Promise<{ slug: string }> };
export const dynamic = "force-dynamic";
export async function generateStaticParams() { return (await getEngineers()).map((engineer) => ({ slug: engineer.slug })); }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const engineer = await getEngineerBySlug((await params).slug);
  return localizedMetadata({ ...(engineer ? { title: `${engineer.displayName} | MATRIX 엔지니어` } : {}), formatDetection: { telephone: false } }, engineer);
}
export default async function EngineerDetail({ params }: Props) {
  const engineer = await getEngineerBySlug((await params).slug);
  if (!engineer) notFound();
  return <div className="matrix-page engineer-profile-page"><SiteHeader active="engineers" /><PublicDataLanguage data={engineer}><EngineerPublicProfile engineer={engineer} year={new Date().getFullYear()} /></PublicDataLanguage><SiteFooter /></div>;
}
