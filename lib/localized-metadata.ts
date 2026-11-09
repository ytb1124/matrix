import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { hasKorean, localizedHref, translateText, translationCandidates } from "./i18n";
import { getEnglishDictionary, publicTranslationSources, translateSources, translationBindings } from "./translation-service";

export async function localizedMetadata(metadata: Metadata): Promise<Metadata> {
  const incoming = await headers();
  const locale = (incoming.get("x-matrix-locale") ?? (await cookies()).get("matrix_locale")?.value) === "en" ? "en" : "ko";
  const path = incoming.get("x-matrix-pathname") || "/";
  const dictionary = locale === "en" ? await getEnglishDictionary() : {};
  if (locale === "en") {
    const candidates=[...new Set([metadata.title,metadata.description].filter((value):value is string=>typeof value === "string").filter(value=>hasKorean(translateText(value,locale,dictionary))).flatMap(translationCandidates))].filter(source=>!Object.hasOwn(dictionary,source));
    if (candidates.length) {
      const allowed=await publicTranslationSources();
      const safe=candidates.filter(source=>allowed.has(source)).slice(0,8);
      const bindings=safe.length ? await translationBindings() : null;
      if (bindings) {
        try { Object.assign(dictionary,(await translateSources(bindings,safe)).translations); }
        catch { /* Retain source metadata if the translation service is unavailable. */ }
      }
    }
  }
  return { ...metadata,
    ...(typeof metadata.title === "string" ? { title: translateText(metadata.title, locale, dictionary) } : {}),
    ...(typeof metadata.description === "string" ? { description: translateText(metadata.description, locale, dictionary) } : {}),
    alternates: { canonical: localizedHref(path, locale), languages: { ko: path, en: localizedHref(path, "en"), "x-default": path } },
    openGraph: { type: "website", siteName: "MATRIX", images: [{ url: "https://stagematrix.site/matrix-share-v8.png", width: 1200, height: 630, alt: locale === "en" ? "MATRIX — Venues, engineers and technical information for your show in Korea" : "MATRIX — 공간과 사람, 공연에 필요한 정보를 한곳에" }], ...metadata.openGraph, locale: locale === "en" ? "en_US" : "ko_KR", alternateLocale: locale === "en" ? "ko_KR" : "en_US" },
  };
}
