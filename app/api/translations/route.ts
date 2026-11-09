import { createClient } from "@supabase/supabase-js";
import { getPublicSupabaseConfig } from "@/lib/venue-data";
import { effectiveEnglish, getEnglishDictionary, publicTranslationSources, translateSources, translationBindings, type TranslationRow } from "@/lib/translation-service";
import { normalizeText } from "@/lib/i18n";

const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
async function admin(request: Request): Promise<string | null> {
  const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  const config = getPublicSupabaseConfig();
  if (!token || !config.url || !config.publishableKey) return null;
  const client = createClient(config.url, config.publishableKey, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) return null;
  const access = await client.from("admin_users").select("user_id").eq("user_id", data.user.id).maybeSingle();
  return !access.error && access.data ? data.user.id : null;
}
function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  return !origin || origin === new URL(request.url).origin;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  if (url.searchParams.get("admin") !== "1") return json({ translations: await getEnglishDictionary() });
  if (!await admin(request)) return json({ error: "관리자 권한이 필요합니다." }, 403);
  const bindings = await translationBindings();
  if (!bindings) return json({ error: "번역 저장소를 연결해 주세요." }, 503);
  const offset = Math.max(0, Math.floor(Number(url.searchParams.get("offset")) || 0));
  const search = (url.searchParams.get("q") || "").slice(0, 100);
  const rows = await bindings.TRANSLATION_DB.prepare("SELECT * FROM translations WHERE source LIKE ? OR english LIKE ? ORDER BY updated_at DESC,source LIMIT 50 OFFSET ?").bind(`%${search}%`, `%${search}%`, offset).all<TranslationRow>();
  return json({ rows: rows.results.map(row => ({ ...row,english:effectiveEnglish(row) })) });
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ error: "Invalid origin" }, 403);
  if (Number(request.headers.get("content-length") || 0) > 100000) return json({ error: "Request too large" }, 413);
  let body: { texts?: unknown };
  try { const raw = await request.text(); if (raw.length > 100000) return json({ error: "Request too large" }, 413); body = JSON.parse(raw); }
  catch { return json({ error: "Invalid JSON" }, 400); }
  if (!Array.isArray(body.texts) || body.texts.length > 20 || body.texts.some(text => typeof text !== "string" || text.length > 4000)) return json({ error: "Invalid source strings" }, 400);
  const texts = [...new Set((body.texts as string[]).map(normalizeText))];
  const allowed = await publicTranslationSources();
  const safe = texts.filter(text => allowed.has(text));
  const bindings = await translationBindings();
  if (!bindings) return json({ translations: {}, pending: true }, 503);
  return json(await translateSources(bindings, safe));
}

export async function PATCH(request: Request) {
  if (!sameOrigin(request)) return json({ error: "Invalid origin" }, 403);
  const userId = await admin(request);
  if (!userId) return json({ error: "관리자 권한이 필요합니다." }, 403);
  const bindings = await translationBindings();
  if (!bindings) return json({ error: "번역 저장소를 연결해 주세요." }, 503);
  let body: { source?: unknown; english?: unknown };
  try { const raw = await request.text(); if (raw.length > 25000) return json({ error: "내용이 너무 깁니다." }, 413); body = JSON.parse(raw); }
  catch { return json({ error: "잘못된 요청입니다." }, 400); }
  if (typeof body.source !== "string" || typeof body.english !== "string" || !body.english.trim() || body.english.length > 16000) return json({ error: "원문과 영문 번역을 입력해 주세요." }, 400);
  const source = normalizeText(body.source);
  if (!(await publicTranslationSources()).has(source)) return json({ error: "공개 원문만 번역할 수 있습니다." }, 400);
  const placeholders = source.match(/\{\d+\}/g) ?? [];
  if (placeholders.some(token => !(body.english as string).includes(token))) return json({ error: "{0} 등의 변수 표시는 그대로 유지해 주세요." }, 400);
  await bindings.TRANSLATION_DB.prepare("INSERT INTO translations(source,english,mode,status,updated_by) VALUES(?,?,'manual','ready',?) ON CONFLICT(source) DO UPDATE SET english=excluded.english,mode='manual',status='ready',updated_at=datetime('now'),updated_by=excluded.updated_by").bind(source, body.english.trim(), userId).run();
  return json({ saved: true, updatedBy: userId });
}
