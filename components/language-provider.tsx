"use client";

import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentPropsWithRef, type ReactNode, type JSX } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Globe } from "lucide-react";
import { hasKorean, isSourceUrl, localizedHref, normalizeText, translateText, translationKey, unlocalizedPath, type Dictionary, type Locale } from "@/lib/i18n";

const LanguageContext = createContext({ locale: "ko" as Locale, dictionary: {} as Dictionary, request: (() => {}) as (text: string) => void });

export function LanguageProvider({ locale, dictionary: initial, children }: { locale: Locale; dictionary: Dictionary; children: ReactNode }) {
  const [dictionary, setDictionary] = useState(initial);
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const queued = useRef(new Set<string>());
  const seen = useRef(new Set<string>());
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const active = useRef(true);
  const flushing = useRef(false);
  const retries = useRef(new Map<string,number>());
  const flush = useCallback(async function flushQueue() {
    if (flushing.current || !queued.current.size || !active.current) return;
    flushing.current = true;
    setStatus("loading");
    let failed = false;
    try {
      while (queued.current.size && active.current) {
        const texts = [...queued.current].slice(0, 20);
        texts.forEach(text => queued.current.delete(text));
        const response = await fetch("/api/translations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ texts }) });
        if (!response.ok) { failed = true; continue; }
        const data = await response.json() as { translations: Dictionary; pending?: boolean };
        if (active.current) setDictionary(current => ({ ...current, ...data.translations }));
        if (data.pending) {
          failed = true;
          for (const text of texts) if (!Object.hasOwn(data.translations,text) && (retries.current.get(text) ?? 0)<3) {
            retries.current.set(text,(retries.current.get(text) ?? 0)+1);
            queued.current.add(text);
          }
          break;
        }
      }
    } catch { failed = true; }
    finally {
      flushing.current = false;
      if (active.current) {
        setStatus(queued.current.size ? "loading" : failed ? "error" : "idle");
        if (queued.current.size) timer.current=setTimeout(() => { void flushQueue(); },5000);
      }
    }
  }, []);
  const request = useCallback((source: string) => {
    if (locale !== "en" || !hasKorean(source) || isSourceUrl(source)) return;
    // Member-entered text on private pages stays in the browser. Their UI copy
    // already ships in the English dictionary.
    if (/^\/en\/(?:tools\/rider|account|engineers\/me)(?:\/|$)/.test(window.location.pathname)) return;
    const text = normalizeText(source);
    if (!text || Object.hasOwn(initial,text) || text.length > 4000 || !hasKorean(translateText(text,"en",initial))) return;
    for (const candidate of new Set([text, translationKey(text)])) {
      if (Object.hasOwn(initial,candidate) || seen.current.has(candidate)) continue;
      seen.current.add(candidate);
      queued.current.add(candidate);
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { void flush(); }, 100);
  }, [locale, initial, flush]);
  useEffect(() => { active.current = true; return () => { active.current = false; clearTimeout(timer.current); }; }, []);
  const context = useMemo(() => ({ locale, dictionary, request }), [locale, dictionary, request]);
  return <LanguageContext.Provider value={context}>{children}{locale === "en" && status !== "idle" && <div className="language-status" role="status">{status === "loading" ? "Translating recently updated content…" : "Some new content is awaiting English translation."} <Link href="/" prefetch={false}>View Korean</Link></div>}</LanguageContext.Provider>;
}

export function ContentDictionary({ dictionary, children }: { dictionary: Dictionary; children: ReactNode }) {
  const parent = useContext(LanguageContext);
  const context = useMemo(() => ({ ...parent, dictionary: { ...parent.dictionary, ...dictionary } }), [parent, dictionary]);
  return <LanguageContext.Provider value={context}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  return { ...context, t: (text: string) => translateText(text, context.locale, context.dictionary), href: (path: string) => localizedHref(path, context.locale) };
}

export function T({ children }: { children: ReactNode }) {
  const { locale, dictionary, request } = useContext(LanguageContext);
  const text = typeof children === "string" ? children : "";
  useEffect(() => { if (text && !Object.hasOwn(dictionary, normalizeText(text)) && translateText(text, locale, dictionary) === text) request(text); }, [text, locale, dictionary, request]);
  if (Array.isArray(children)) return children.map((child, index) => <T key={index}>{child}</T>);
  return typeof children === "string" ? translateText(children, locale, dictionary) : children;
}

export function L<Tag extends keyof JSX.IntrinsicElements>({ as, ...props }: { as: Tag } & ComponentPropsWithRef<Tag>) {
  const { locale, dictionary, request } = useContext(LanguageContext);
  const next = { ...props } as Record<string, unknown>;
  const labels = ["aria-label", "title", "placeholder", "alt"];
  const optionText = as === "option" ? (Array.isArray(next.children) ? next.children.join("") : typeof next.children === "string" || typeof next.children === "number" ? String(next.children) : "") : "";
  const sourceLabels = [...labels.map(key => typeof next[key] === "string" ? next[key] as string : ""), optionText].join("\n");
  useEffect(() => { sourceLabels.split("\n").forEach(text => { if (text && !Object.hasOwn(dictionary, normalizeText(text)) && translateText(text, locale, dictionary) === text) request(text); }); }, [sourceLabels, locale, dictionary, request]);
  for (const key of labels) if (typeof next[key] === "string") next[key] = translateText(next[key] as string, locale, dictionary);
  if (as === "a" && typeof next.href === "string") next.href = localizedHref(next.href, locale);
  if (as === "form" && typeof next.action === "string") next.action = localizedHref(next.action, locale);
  // Option children must stay text; its original value must survive translation.
  if (as === "option") {
    if (optionText) {
      next.value ??= optionText;
      next.children = translateText(optionText, locale, dictionary);
    }
  }
  return createElement(as, next);
}

export function LocaleLink(props: ComponentPropsWithRef<typeof Link>) {
  const { t, href } = useLanguage();
  return <Link {...props} href={typeof props.href === "string" ? href(props.href) : props.href} prefetch={props.prefetch ?? false}
    aria-label={props["aria-label"] && t(props["aria-label"])} title={props.title && t(props.title)} />;
}

export function LanguageSwitch() {
  const { locale, dictionary } = useContext(LanguageContext);
  const pathname = usePathname() || "/";
  const path = unlocalizedPath(pathname);
  if (/^\/admin(?:\/|$)/.test(path)) return null;
  const switchTo = (next: Locale) => {
    document.cookie=`matrix_locale=${next}; Path=/; Max-Age=31536000; SameSite=Lax${window.location.protocol === "https:" ? "; Secure" : ""}`;
    const url = new URL(window.location.href);
    url.pathname = localizedHref(unlocalizedPath(url.pathname), next);
    const query = url.searchParams.get("q");
    if (next === "ko" && query) {
      const original = Object.entries(dictionary).find(([source,english]) => hasKorean(source) && english.toLocaleLowerCase() === query.toLocaleLowerCase());
      if (original) url.searchParams.set("q",original[0]);
    }
    window.location.assign(url.href);
  };
  const nextLocale = locale === "ko" ? "en" : "ko";
  return <button type="button" className="language-switch" onClick={() => switchTo(nextLocale)}><Globe aria-hidden="true" /><span lang={nextLocale}>{nextLocale === "en" ? "English" : "한국어"}</span></button>;
}

export function KoreanAddress({ address }: { address: string }) {
  const { locale } = useContext(LanguageContext);
  const [copied, setCopied] = useState(false);
  if (locale !== "en" || !address) return null;
  return <aside className="korean-address"><strong>Korean address for taxis & navigation</strong><p lang="ko" translate="no">{address}</p><button type="button" onClick={async () => { try { await navigator.clipboard.writeText(address); setCopied(true); } catch { setCopied(false); } }}>{copied ? "Copied" : "Copy Korean address"}</button><small>Prices are in KRW. Dates and times are Korea Standard Time (UTC+9).</small></aside>;
}
