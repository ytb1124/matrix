import type { Metadata } from "next";
import { AdminConsole } from "@/components/admin-console";
import { getPublicSupabaseConfig } from "@/lib/venue-data";

export const metadata: Metadata = { title: "기존 상세·이미지 편집 | MATRIX", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default function LegacyAdminPage() { return <AdminConsole config={getPublicSupabaseConfig()} />; }
