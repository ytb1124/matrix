import type { ReactNode } from "react";
import { ContentDictionary } from "@/components/language-provider";
import { requestLanguage } from "@/lib/localized-metadata";
import { translationsForPublicData } from "@/lib/translation-service";

/** Only pass data already selected for display by an anonymous public query. */
export async function PublicDataLanguage({ data, children }: { data: unknown; children: ReactNode }) {
  const { locale } = await requestLanguage();
  if (locale !== "en") return children;
  return <ContentDictionary dictionary={await translationsForPublicData(data)}>{children}</ContentDictionary>;
}
