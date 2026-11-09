import { localizedMetadata } from "@/lib/localized-metadata";
import type { Metadata } from "next";
import { AuthCallback } from "@/components/auth-callback";

const pageMetadata: Metadata = { title: "로그인 확인 | MATRIX", robots: { index: false, follow: false } };

export default function AuthCallbackPage() {
  return <main className="account-shell"><AuthCallback /></main>;
}

export async function generateMetadata(): Promise<Metadata> { return localizedMetadata(pageMetadata); }
