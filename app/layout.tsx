import type { Metadata } from "next";
import { PageviewTracker } from "@/components/pageview-tracker";
import { SiteAuthProvider } from "@/components/site-auth-provider";
import { FavoritesProvider } from "@/components/favorites-provider";
import { getPublicSupabaseConfig } from "@/lib/venue-data";
import { cookies, headers } from "next/headers";
import { LanguageProvider } from "@/components/language-provider";
import { getEnglishDictionary } from "@/lib/translation-service";
import { localizedMetadata } from "@/lib/localized-metadata";
import "./globals.css";
import "./detail-admin.css";
import "./engineer-profile.css";
import "./account.css";
import "./favorites.css";
import "./mobile.css";
import "./language.css";
import "./site-chrome.css";

const rootMetadata: Metadata = {
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "MATRIX", statusBarStyle: "default" },
  metadataBase: new URL("https://stagematrix.site"),
  title: "MATRIX | 공연장 정보 비영리 플랫폼",
  description: "서울 공연장의 대관료와 기술 사양을 비교하고, 공연에 함께할 엔지니어를 찾아보세요.",
  openGraph: {
    type: "website",
    locale: "ko_KR",
    siteName: "MATRIX",
    images: [
      {
        url: "https://stagematrix.site/matrix-share-v8.png",
        width: 1200,
        height: 630,
        type: "image/png",
        alt: "MATRIX — 공연을 준비하는 엔지니어와 아티스트를 위해. 공간과 사람, 공연에 필요한 정보를 한곳에",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    images: [{ url: "https://stagematrix.site/matrix-share-v8.png", alt: "MATRIX — 공연을 준비하는 엔지니어와 아티스트를 위해. 공간과 사람, 공연에 필요한 정보를 한곳에" }],
  },
  icons: {
    apple: [{ url: "/icons/matrix-180-v2.png", sizes: "180x180", type: "image/png" }],
    icon: [{ url: "/icons/matrix-192-v2.png", sizes: "192x192", type: "image/png" }],
    shortcut: "/icons/matrix-192-v2.png",
  },
};

export async function generateMetadata(): Promise<Metadata> { return localizedMetadata(rootMetadata); }

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const requestedLocale = (await headers()).get("x-matrix-locale");
  const locale = (requestedLocale ?? (await cookies()).get("matrix_locale")?.value) === "en" ? "en" : "ko";
  const dictionary = locale === "en" ? await getEnglishDictionary() : {};
  return (
    <html lang={locale}>
      <body className="antialiased"><LanguageProvider locale={locale} dictionary={dictionary}><SiteAuthProvider config={getPublicSupabaseConfig()}><FavoritesProvider>{children}</FavoritesProvider></SiteAuthProvider><PageviewTracker config={getPublicSupabaseConfig()} /></LanguageProvider></body>
    </html>
  );
}
