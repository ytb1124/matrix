import type { Metadata } from "next";
import { AdminConsoleV2 } from "@/components/admin-console-v2";
import { getPublicSupabaseConfig } from "@/lib/venue-data";

import "../workspace-ui.css";
import "./dashboard.css";
import "./accounts.css";

export const metadata: Metadata = { title: "관리자 | MATRIX", manifest: "/admin.webmanifest", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default function AdminPage() {
  return <AdminConsoleV2 config={getPublicSupabaseConfig()} naverMapClientId={process.env.NEXT_PUBLIC_NAVER_MAP_CLIENT_ID ?? ""} />;
}
