import { translationModel, translationPrompt, translationInput, parseTranslations } from "./translations/model.ts";
import seed from "./translations/seed.en.json" with { type: "json" };
import generated from "./translations/generated.en.json" with { type: "json" };
import sources from "./translations/source-catalog.json" with { type: "json" };
import { hasKorean, isSourceUrl, normalizeText, type Dictionary } from "./i18n.ts";

export type TranslationBindings = { TRANSLATION_DB: D1Database; AI: { run(model: string, input: Record<string, unknown>): Promise<{ response?: string | Record<string, unknown> }> } };
export type TranslationRow = { source: string; english: string; mode: "auto" | "manual"; status: "pending" | "ready" | "error"; updated_at: string; updated_by?: string | null; attempts: number };
const staticSources = new Set(sources);
const baseline: Dictionary = { ...generated, ...seed };
export function effectiveEnglish(row: TranslationRow): string {
  return !row.updated_by && Object.hasOwn(seed,row.source) ? (seed as Dictionary)[row.source] : row.english;
}

export async function translationBindings(): Promise<TranslationBindings | null> {
  try { const { env } = await import("cloudflare:workers"); return (env as unknown as Partial<TranslationBindings>).TRANSLATION_DB ? env as unknown as TranslationBindings : null; }
  catch { return null; }
}

const unbundledSources = JSON.stringify(sources.filter(source => !Object.hasOwn(baseline, source)));

export async function getUiDictionary(): Promise<Dictionary> {
  const dictionary = { ...baseline };
  const bindings = await translationBindings();
  if (bindings) {
    try {
      const edits = await bindings.TRANSLATION_DB.prepare("SELECT source, english FROM translations WHERE (updated_by IS NOT NULL OR source IN (SELECT value FROM json_each(?))) AND status='ready' AND english<>''").bind(unbundledSources).all<{ source: string; english: string }>();
      for (const row of edits.results) if (staticSources.has(row.source) || Object.hasOwn(seed, row.source)) dictionary[row.source] = row.english;
    } catch { /* Bundled UI translations also work offline. */ }
  }
  return dictionary;
}

export async function translationsForPublicData(data: unknown): Promise<Dictionary> {
  const keys = [...collectPublicStrings(data)].filter(key => !Object.hasOwn(baseline, key));
  if (!keys.length) return {};
  const bindings = await translationBindings();
  if (!bindings) return {};
  try {
    const query = bindings.TRANSLATION_DB.prepare("SELECT source, english FROM translations WHERE source IN (SELECT value FROM json_each(?)) AND status='ready' AND english<>''");
    const statements = [];
    for (let i = 0; i < keys.length; i += 100) statements.push(query.bind(JSON.stringify(keys.slice(i, i + 100))));
    const pages = await bindings.TRANSLATION_DB.batch<{ source: string; english: string }>(statements);
    return Object.fromEntries(pages.flatMap(page => page.results.map(row => [row.source, row.english])));
  } catch { return {}; }
}

export async function getEnglishDictionary(): Promise<Dictionary> {
  const bindings = await translationBindings();
  if (!bindings) return { ...baseline };
  try {
    const allowed = await publicTranslationSources();
    const result = await bindings.TRANSLATION_DB.prepare("SELECT source, english, updated_by FROM translations WHERE status='ready' AND english<>'' LIMIT 10000").all<{ source: string; english: string; updated_by: string | null }>();
    return { ...baseline, ...Object.fromEntries(result.results.filter(row => allowed.has(row.source) && (row.updated_by || !Object.hasOwn(seed,row.source))).map(row => [row.source, row.english])) };
  } catch { return { ...baseline }; }
}

export function collectPublicStrings(value: unknown, target = new Set<string>()): Set<string> {
  if (typeof value === "string") {
    if (!hasKorean(value) || isSourceUrl(value)) return target;
    // The detail page groups rates and equipment. Intro cards show individual entries.
    for (const part of [value, ...value.split(/\s+·\s+|[\r\n]+/)]) {
      const text = normalizeText(part);
      if (hasKorean(text) && text.length <= 4000) target.add(text);
    }
  }
  else if (Array.isArray(value)) value.forEach(item => collectPublicStrings(item, target));
  else if (value && typeof value === "object") Object.values(value).forEach(item => collectPublicStrings(item, target));
  return target;
}

export async function publicTranslationSources() {
  const allowed = new Set(sources);
  // Anonymous readers apply the same visibility and consent rules as public
  // pages. Never send pending profiles, member settings or admin drafts to AI.
  const [{ getVenues }, { getEngineers }] = await Promise.all([import("./venue-data"), import("./engineer-data")]);
  const results = await Promise.allSettled([getVenues(), getEngineers()]);
  for (const result of results) if (result.status === "fulfilled") collectPublicStrings(result.value, allowed);
  return allowed;
}


export async function translateSources(bindings: TranslationBindings, requested: string[]): Promise<{ translations: Dictionary; pending: boolean }> {
  const texts = [...new Set(requested.map(normalizeText))].filter(text => hasKorean(text) && text.length <= 4000);
  const translations: Dictionary = {};
  const missing: string[] = [];
  let pending = false;
  for (const text of texts) {
    const row = await bindings.TRANSLATION_DB.prepare("SELECT * FROM translations WHERE source=?").bind(text).first<TranslationRow>();
    if (Object.hasOwn(seed,text) && !row?.updated_by) translations[text] = (seed as Dictionary)[text];
    else if (row?.status === "ready" && row.english) translations[text] = row.english;
    else if (Object.hasOwn(baseline, text) && row?.mode !== "manual") translations[text] = baseline[text];
    else {
      // Atomic lease prevents simultaneous visitors from translating a source
      // twice. Failed/stale jobs may retry, while manual edits are never claimed.
      const claim = await bindings.TRANSLATION_DB.prepare("INSERT INTO translations(source,status,attempts) VALUES(?,'pending',1) ON CONFLICT(source) DO UPDATE SET status='pending',updated_at=datetime('now'),attempts=attempts+1 WHERE mode='auto' AND (status='error' AND updated_at<datetime('now','-1 minute') OR status='pending' AND updated_at<datetime('now','-2 minutes')) AND attempts<5 RETURNING source").bind(text).first();
      if (claim) missing.push(text); else pending = true;
    }
  }
  for (let offset = 0; offset < missing.length; offset += 8) {
    const batch = missing.slice(offset, offset + 8);
    const characters = batch.reduce((sum, text) => sum + text.length, 0);
    const allowance = await bindings.TRANSLATION_DB.prepare("INSERT INTO translation_usage(day,characters) VALUES(date('now'),?) ON CONFLICT(day) DO UPDATE SET characters=characters+excluded.characters WHERE characters+excluded.characters<=150000 RETURNING characters").bind(characters).first();
    try {
      if (!allowance) throw new Error("Daily translation budget reached");
      let timeout: ReturnType<typeof setTimeout> | undefined;
      const result = await Promise.race([
        bindings.AI.run(translationModel, { messages: [{ role: "system", content: translationPrompt }, { role: "user", content: translationInput(batch) }], temperature: 0, max_tokens: 4096, response_format: { type: "json_object" } }),
        new Promise<never>((_,reject) => { timeout=setTimeout(() => reject(new Error("Translation timed out")),25000); }),
      ]).finally(() => clearTimeout(timeout));
      const values = parseTranslations(result.response, batch);
      for (const [source, english] of Object.entries(values)) {
        // An administrator may have edited this item while AI was running.
        await bindings.TRANSLATION_DB.prepare("UPDATE translations SET english=?,status='ready',updated_at=datetime('now') WHERE source=? AND mode='auto'").bind(english, source).run();
        const saved = await bindings.TRANSLATION_DB.prepare("SELECT english FROM translations WHERE source=? AND status='ready'").bind(source).first<{ english: string }>();
        if (saved) translations[source] = saved.english;
      }
    } catch {
      pending = true;
      await bindings.TRANSLATION_DB.batch(batch.map(text => bindings.TRANSLATION_DB.prepare("UPDATE translations SET status='error',updated_at=datetime('now') WHERE source=? AND mode='auto'").bind(text)));
    }
  }
  return { translations, pending };
}
