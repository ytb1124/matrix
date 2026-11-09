"use client";

import { useCallback, useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { TranslationRow } from "@/lib/translation-service";

export function AdminTranslations({ supabase }: { supabase: SupabaseClient }) {
  const [rows, setRows] = useState<TranslationRow[]>([]);
  const [query, setQuery] = useState("");
  const [offset, setOffset] = useState(0);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const token = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw new Error("다시 로그인해 주세요.");
    return data.session.access_token;
  }, [supabase]);
  const load = useCallback(async (q: string, skip: number, signal?: AbortSignal) => {
    try {
      const response = await fetch(`/api/translations?admin=1&q=${encodeURIComponent(q)}&offset=${skip}`, { headers: { Authorization: `Bearer ${await token()}` }, signal });
      const data = await response.json() as { error?: string; rows: TranslationRow[] };
      if (!response.ok) throw new Error(data.error || "번역 목록을 불러오지 못했습니다.");
      setRows(data.rows);
    } catch (error) { if (!signal?.aborted) setMessage(error instanceof Error ? error.message : "조회에 실패했습니다."); }
    finally { if (!signal?.aborted) setLoading(false); }
  }, [token]);
  useEffect(() => { const controller = new AbortController(); queueMicrotask(() => { if (!controller.signal.aborted) void load("", 0, controller.signal); }); return () => controller.abort(); }, [load]);
  const save = async (row: TranslationRow) => {
    setSaving(row.source); setMessage("");
    try {
      const response = await fetch("/api/translations", { method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${await token()}` }, body: JSON.stringify({ source: row.source, english: drafts[row.source] ?? row.english }) });
      const data = await response.json() as { error?: string; updatedBy?: string };
      if (!response.ok) throw new Error(data.error || "저장하지 못했습니다.");
      setRows(current => current.map(item => item.source === row.source ? { ...item, english: drafts[row.source] ?? row.english, mode: "manual", status: "ready",updated_by:data.updatedBy } : item));
      setMessage("영문 번역을 저장했습니다. 영문 페이지를 새로 열면 적용됩니다.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "저장에 실패했습니다."); }
    finally { setSaving(null); }
  };
  return <main className="ta-dashboard translation-admin">
    <header><h1>영문 번역 관리</h1><p>공개된 한국어 문구는 영문 화면에서 자동 번역됩니다. 직접 수정한 번역은 자동 번역으로 덮어쓰지 않습니다.</p></header>
    <form onSubmit={event => { event.preventDefault(); setLoading(true); setOffset(0); void load(query, 0); }}><label>한국어·영어 검색<input value={query} onChange={event => setQuery(event.target.value)} placeholder="공연장, 문구 또는 번역 내용" /></label><button disabled={loading}>검색</button></form>
    {message && <p role="status">{message}</p>}
    <p className="translation-variable-hint">문장 안의 {"{0}"}, {"{1}"} 표시는 인원·가격·이름 등이 들어가는 자리입니다. 번역에도 그대로 남겨 주세요.</p>
    {loading && <p role="status">번역 목록을 불러오는 중…</p>}
    {!loading && !rows.length && <p>해당하는 번역이 없습니다. 새로운 공개 문구는 영문 화면에서 처음 조회할 때 자동 번역됩니다.</p>}
    <div className="translation-admin-list">{rows.map(row => <section key={row.source}>
      <div><span>{row.mode === "manual" ? row.updated_by ? "관리자 수정" : "기본 번역" : row.status === "ready" ? "자동 번역" : row.status === "error" ? "번역 재시도 대기" : "번역 중"}</span><p lang="ko">{row.source}</p></div>
      <label>영문 번역<textarea lang="en" rows={3} value={drafts[row.source] ?? row.english} onChange={event => setDrafts(current => ({ ...current, [row.source]: event.target.value }))} /></label>
      <button type="button" onClick={() => void save(row)} disabled={saving !== null || !(drafts[row.source] ?? row.english).trim()}>{saving === row.source ? "저장 중…" : "번역 저장"}</button>
    </section>)}</div>
    <nav aria-label="번역 페이지"><button type="button" disabled={!offset || loading} onClick={() => { const next = Math.max(0, offset - 50); setOffset(next); void load(query, next); }}>이전</button><span>{Math.floor(offset / 50) + 1}페이지</span><button type="button" disabled={rows.length < 50 || loading} onClick={() => { const next = offset + 50; setOffset(next); void load(query, next); }}>다음</button></nav>
  </main>;
}
