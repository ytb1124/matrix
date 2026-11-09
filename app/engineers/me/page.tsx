import { localizedMetadata } from "@/lib/localized-metadata";
import type { Metadata } from "next";
import { EngineerProfileEditor } from "@/components/engineer-profile-editor";
import { SiteFooter } from "@/components/site-chrome";
import { getPublicSupabaseConfig } from "@/lib/venue-data";
import { WorkspaceHeader } from "@/components/workspace-header";
import "../../workspace-ui.css";

const pageMetadata: Metadata = { title: "내 엔지니어 프로필 | MATRIX", robots: { index: false, follow: false } };
export default function EngineerMePage() { return <div className="market-page workspace-page workspace-registration"><WorkspaceHeader active="engineers" /><EngineerProfileEditor config={getPublicSupabaseConfig()} /><SiteFooter /></div>; }

export async function generateMetadata(): Promise<Metadata> { return localizedMetadata(pageMetadata); }
