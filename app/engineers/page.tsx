import { localizedMetadata } from "@/lib/localized-metadata";
import type { Metadata } from "next";
import { getPublicEngineerDirectory } from "@/lib/engineer-data";
import { toEngineerDirectoryEntry } from "@/lib/engineer-directory-entry";
import { EngineerDirectory } from "@/components/engineer-directory";
import "../engineer-directory.css";
import "./directory-refine.css";

const pageMetadata: Metadata = {
  title: "엔지니어 찾기 | MATRIX",
  description: "역할, 경력, 공연 이력을 살펴보고 함께할 엔지니어를 찾으세요.",
};
export const dynamic = "force-dynamic";
export default async function EngineersPage() {
  const engineers = await getPublicEngineerDirectory();
  return <EngineerDirectory engineers={engineers?.map(toEngineerDirectoryEntry) ?? []} unavailable={engineers === null} year={new Date().getFullYear()} />;
}

export async function generateMetadata(): Promise<Metadata> { return localizedMetadata(pageMetadata); }
