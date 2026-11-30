export type Locale = "ko" | "en";
export type Dictionary = Record<string, string>;
export const hasKorean = (value: string) => /[가-힣ㄱ-ㅎㅏ-ㅣ]/.test(value);
export const normalizeText = (value: string) => value.replace(/\s+/g, " ").trim();
export function isSourceUrl(value: string): boolean {
  if (!/^https?:\/\//i.test(value)) return false;
  return URL.canParse(value);
}
const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const templates = sourceCatalog.filter(text => /\{\d+\}/.test(text)).map(text => {
  const literals=text.split(/\{\d+\}/);
  const pattern=literals.map((literal,index)=>`${index ? /^(명|원|개|년|시간|초|곳|건|분|층|번|%)/.test(literal) ? "([\\d,.~– -]+)" : "(.{0,160}?)" : ""}${escapeRegex(literal)}`).join("");
  return { key:text, pattern:new RegExp(`^${pattern}$`), slots:text.match(/\{\d+\}/g) ?? [] };
}).sort((a, b) => b.key.length - a.key.length);
export function translationKey(value: string) {
  const normalized = normalizeText(value);
  if (sourceCatalog.includes(normalized)) return normalized;
  return templates.find(template => template.pattern.test(normalized))?.key ?? normalized;
}
export function translationCandidates(value: string): string[] {
  const text=normalizeText(value);
  const template=templates.find(item=>item.pattern.test(text));
  const parts=template ? text.match(template.pattern)?.slice(1) ?? [] : [];
  return [...new Set([text,...(template ? [template.key] : []),...parts].map(normalizeText))].filter(part=>hasKorean(part) && part.length<=4000);
}
export function unlocalizedPath(path: string) {
  return path.replace(/^\/en(?=\/)/, "").replace(/^\/en(?=[?#]|$)/, "/");
}
export function localizedHref(href: string, locale: Locale) {
  if (!href.startsWith("/") || href.startsWith("//")) return href;
  const path = unlocalizedPath(href);
  if (locale === "ko" || /^\/(api|admin|auth|files|fonts|icons|toolkit-thumbnails|optimized-venue-images|_next)(?:[/?#]|$)/.test(path)) return path;
  return "/en" + path.replace(/^\/(?=[?#]|$)/, "");
}

// Rendering-only translation. Never translate form values, IDs, equipment model
// numbers or filtering keys. Dictionaries are keyed by the current source text,
// so changing Korean copy cannot accidentally reuse an outdated translation.
export function translateText(value: string, locale: Locale, dictionary: Dictionary): string {
  if (locale === "ko" || !hasKorean(value)) return value;
  if (isSourceUrl(value)) return value;
  const key = normalizeText(value);
  const translated = dictionary[key];
  if (Object.hasOwn(dictionary, key)) return value.replace(value.trim(), translated);
  for (const template of templates) {
    const match = key.match(template.pattern);
    if (match && dictionary[template.key]) {
      let result = dictionary[template.key];
      template.slots.forEach((slot, index) => { result = result.replaceAll(slot, translateText(match[index + 1], locale, dictionary)); });
      return result;
    }
  }
  if (value.includes(" · ")) return value.split(" · ").map(part => translateText(part, locale, dictionary)).join(" · ");
  if (value.includes("\n")) return value.split("\n").map(part => translateText(part, locale, dictionary)).join("\n");
  const units = key
    .replace(/([\d,]+)원/g, "KRW $1")
    .replace(/([\d,]+)명/g, "$1 people")
    .replace(/([\d,]+)개/g, "$1")
    .replace(/(\d+)년/g, "$1 years")
    .replace(/(\d+)시간/g, "$1 hours");
  return !hasKorean(units) ? units : value;
}
import sourceCatalog from "./translations/source-catalog.json" with { type: "json" };

