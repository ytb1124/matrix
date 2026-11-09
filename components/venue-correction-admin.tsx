"use client";
/* eslint-disable react-hooks/set-state-in-effect */

import { useCallback, useEffect, useState } from "react";
import { useReviewDraft } from "@/hooks/use-draft-storage";
import type { SupabaseClient } from "@supabase/supabase-js";
import { formatKst } from "@/lib/date-format";

type Correction = {
  id: string;
  venue_id: string;
  issue: string;
  suggestion: string;
  evidence_url: string | null;
  contact: string;
  status: "pending" | "applied" | "rejected";
  review_note: string | null;
  created_at: string;
};

export function VenueCorrectionAdmin({ supabase, venues, onEditVenue }: {
  supabase: SupabaseClient;
  venues: Array<{ id: string; name: string }>;
  onEditVenue: (id: string) => void;
}) {
  const [items, setItems] = useState<Correction[]>([]);
  const { notes, setNote, clearNote, notice } = useReviewDraft(supabase, "venue-correction");
  const [message, setMessage] = useState("");
  const [busyId, setBusyId] = useState("");
  const load = useCallback(async () => {
    const result = await supabase.from("venue_correction_requests").select("*").order("created_at", { ascending: false });
    if (result.error) setMessage(result.error.message);
    else setItems((result.data ?? []) as Correction[]);
  }, [supabase]);
  useEffect(() => { void load(); }, [load]);

  async function review(item: Correction, status: "applied" | "rejected") {
    const note = (notes[item.id] ?? item.review_note ?? "").trim();
    if (status === "rejected" && !note) {
      setMessage("반려 사유를 입력해 주세요.");
      return;
    }
    setBusyId(item.id);
    setMessage("");
    const result = await supabase.from("venue_correction_requests").update({
      status, review_note: note || null, reviewed_at: new Date().toISOString(),
    }).eq("id", item.id);
    setBusyId("");
    if (result.error) setMessage(result.error.message);
    else {
      clearNote(item.id);
      setMessage(status === "applied" ? "반영 완료로 표시했습니다." : "요청을 반려했습니다.");
      await load();
    }
  }

  return <main className="admin-editor correction-admin">
    <header><div><p>정보 검토</p><h1>공연장 정정 요청</h1></div></header>
    <p className="correction-admin-intro">증빙을 확인하고 공연장 정보를 수정·저장한 뒤 반영 완료로 표시하세요. 연락처는 관리자에게만 표시됩니다.</p>
    {notice && <p className="draft-notice" role="status">{notice}</p>}
    {message && <p className="admin-message" role="status">{message}</p>}
    {!items.length && <p className="correction-admin-empty">접수된 정정 요청이 없습니다.</p>}
    {items.map((item) => <article className="correction-admin-card" key={item.id}>
      <div className="correction-admin-head"><h2>{venues.find((venue) => venue.id === item.venue_id)?.name ?? "삭제된 공연장"}</h2><span>{item.status === "pending" ? "검토 대기" : item.status === "applied" ? "반영 완료" : "반려"}</span></div>
      <small>{formatKst(item.created_at) ?? item.created_at}</small>
      <dl><div><dt>잘못된 정보</dt><dd>{item.issue}</dd></div><div><dt>수정 제안</dt><dd>{item.suggestion}</dd></div><div><dt>증빙</dt><dd>{item.evidence_url ? <a href={item.evidence_url} target="_blank" rel="noreferrer">출처 열기</a> : "미제출"}</dd></div><div><dt>연락처</dt><dd>{item.contact}</dd></div></dl>
      <label>검토 메모 <textarea value={notes[item.id] ?? item.review_note ?? ""} onChange={(event) => setNote(item.id, event.target.value)} disabled={item.status !== "pending"} /></label>
      {item.status === "pending" && <div className="correction-admin-actions">
        <button type="button" onClick={() => onEditVenue(item.venue_id)}>공연장 정보 편집</button>
        <button type="button" disabled={busyId === item.id} onClick={() => void review(item, "applied")}>반영 완료</button>
        <button type="button" disabled={busyId === item.id} onClick={() => void review(item, "rejected")}>반려</button>
      </div>}
    </article>)}
  </main>;
}
