import { cache } from "react";
import sourceCatalog from "./translations/source-catalog.json";
import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { hasKorean, localizedHref, translateText, translationCandidates } from "./i18n";
import { getUiDictionary, collectPublicStrings, translationsForPublicData, translateSources, translationBindings } from "./translation-service";

export const requestLanguage = cache(async () => {
  const incoming = await headers();
  const locale = (incoming.get("x-matrix-locale") ?? (await cookies()).get("matrix_locale")?.value) === "en" ? "en" : "ko";
  const path = incoming.get("x-matrix-pathname") || "/";
  const dictionary = locale === "en" ? await getUiDictionary() : {};
  return { locale: locale as "ko" | "en", path, dictionary, t: (text: string) => translateText(text, locale, dictionary) };
});

export async function localizedMetadata(metadata: Metadata, publicData?: unknown, canonicalPath?: string): Promise<Metadata> {
  const language = await requestLanguage();
  const { locale } = language;
  const path = canonicalPath ?? language.path;
  let dictionary = locale === "en" && publicData
    ? { ...language.dictionary, ...await translationsForPublicData(publicData) }
    : language.dictionary;
  const t = (text: string) => translateText(text, locale, dictionary);
  if (locale === "en") {
    const candidates=[...new Set([metadata.title,metadata.description].filter((value):value is string=>typeof value === "string").filter(value=>hasKorean(translateText(value,locale,dictionary))).flatMap(translationCandidates))].filter(source=>!Object.hasOwn(dictionary,source));
    if (candidates.length) {
      const allowed=collectPublicStrings(publicData, new Set(sourceCatalog));
      const safe=candidates.filter(source=>allowed.has(source)).slice(0,8);
      const bindings=safe.length ? await translationBindings() : null;
      if (bindings) {
        try { dictionary = { ...dictionary, ...(await translateSources(bindings,safe)).translations }; }
        catch { /* Retain source metadata if the translation service is unavailable. */ }
      }
    }
  }
  return { ...metadata,
    ...(typeof metadata.title === "string" ? { title: t(metadata.title) } : {}),
    ...(typeof metadata.description === "string" ? { description: t(metadata.description) } : {}),
    alternates: { canonical: localizedHref(path, locale), languages: { ko: path, en: localizedHref(path, "en"), "x-default": path } },
    openGraph: { type: "website", siteName: "MATRIX", images: [{ url: "https://stagematrix.site/matrix-share-v8.png", width: 1200, height: 630, alt: locale === "en" ? "MATRIX — Venues, engineers and technical information for your show in Korea" : "MATRIX — 공간과 사람, 공연에 필요한 정보를 한곳에" }], ...metadata.openGraph,
      ...(typeof metadata.openGraph?.title === "string" ? { title: t(metadata.openGraph.title) } : {}),
      ...(typeof metadata.openGraph?.description === "string" ? { description: t(metadata.openGraph.description) } : {}),
      ...(typeof metadata.openGraph?.url === "string" ? { url: localizedHref(metadata.openGraph.url, locale) } : {}),
      locale: locale === "en" ? "en_US" : "ko_KR", alternateLocale: locale === "en" ? "ko_KR" : "en_US" },
  };
}
