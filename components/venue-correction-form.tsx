"use client";

/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useState } from "react";
import { draftKey } from "@/lib/browser-draft";
import { useDraftStorage } from "@/hooks/use-draft-storage";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";

export function VenueCorrectionForm({ venueId, config }: {
  venueId?: string;
  config: { url: string; publishableKey: string };
}) {
  const [open, setOpen] = useState(false);
  const [fields, setFields] = useState({ issue: "", suggestion: "", evidenceUrl: "", contact: "" });
  const { issue, suggestion, evidenceUrl, contact } = fields;
  const { restore, backup, clear, notice } = useDraftStorage<typeof fields>(venueId ? draftKey(config.url, "visitor", "venue-correction", venueId) : null);
  useEffect(() => {
    const restored = restore({ issue: "", suggestion: "", evidenceUrl: "", contact: "" });
    setFields(restored);
    if (Object.values(restored).some(Boolean)) setOpen(true);
  }, [restore]);
  const change = (key: keyof typeof fields, value: string) => { const next = { ...fields, [key]: value }; setFields(next); backup(next); };
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  if (!venueId || !config.url || !config.publishableKey) return null;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!venueId) return;
    setBusy(true);
    setMessage("");
    const supabase = getSupabaseBrowserClient(config);
    const result = await supabase?.from("venue_correction_requests").insert({
      venue_id: venueId,
      issue: issue.trim(),
      suggestion: suggestion.trim(),
      evidence_url: evidenceUrl.trim() || null,
      contact: contact.trim(),
    });
    setBusy(false);
    if (!result || result.error) {
      setMessage("제출에 실패했습니다. 잠시 후 다시 시도해 주세요.");
      return;
    }
    clear();
    setFields({ issue: "", suggestion: "", evidenceUrl: "", contact: "" });
    setMessage("정정 요청을 접수했습니다. 관리자 검토 후 반영됩니다.");
  }

  return (
    <section className="detail-correction">
      <h2>정보 정정 요청</h2>
      <p>잘못된 정보나 바뀐 내용을 알려주세요. 관리자 검토 후 반영합니다.</p>
      <button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
        {open ? "양식 닫기" : "정정 요청하기"}
      </button>
      {open && <form onSubmit={submit}>
        {notice && <p className="draft-notice" role="status">{notice}</p>}
        <label>잘못된 정보 <textarea value={issue} onChange={(event) => change("issue", event.target.value)} required minLength={5} maxLength={2000} placeholder="현재 표시된 내용과 무엇이 잘못되었는지 적어주세요." /></label>
        <label>수정 제안 <textarea value={suggestion} onChange={(event) => change("suggestion", event.target.value)} required minLength={5} maxLength={4000} placeholder="정확한 내용으로 어떻게 바꾸면 좋을지 적어주세요." /></label>
        <label>출처·증빙 링크 <input type="url" value={evidenceUrl} onChange={(event) => change("evidenceUrl", event.target.value)} maxLength={2000} placeholder="https:// (선택)" /></label>
        <label>연락처 <input value={contact} onChange={(event) => change("contact", event.target.value)} required minLength={3} maxLength={200} placeholder="이메일 또는 전화번호" /></label>
        <small>연락처는 확인이 필요할 때만 사용하며 공개되지 않습니다.</small>
        <button type="submit" disabled={busy}>{busy ? "제출 중" : "검토 요청 제출"}</button>
      </form>}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
