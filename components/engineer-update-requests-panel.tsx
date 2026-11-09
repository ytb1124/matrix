"use client";

/* eslint-disable @next/next/no-img-element, react-hooks/set-state-in-effect */
import { useCallback, useEffect, useState } from "react";
import { useReviewDraft } from "@/hooks/use-draft-storage";
import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeEngineerFields, type EngineerFieldsValue } from "@/components/engineer-fields";

import { validateCredits, projectCategories } from "@/lib/engineer-profile";
import { offeringReviewText, validateEngineerPublication } from "@/lib/engineer-services";
type Request = { engineer_id: string; status: string; proposed: Record<string, unknown>; updated_at: string; engineers: Record<string, unknown> | null };
const titles: Partial<Record<keyof EngineerFieldsValue, string>> = {
  display_name: "이름 또는 활동명", headline: "한 줄 소개", bio: "상세 소개", region: "활동 지역",
  career_start_year: "활동 시작 연도", roles: "가능한 역할",
  genres: "주요 장르", skills: "Skills", equipment: "장비 / 콘솔", credits: "프로젝트 · 사진 · 자료 링크",
  services: "제공 서비스 · 요금 · 추가 조건", career_history: "경력 · 소속", certifications: "자격증",
  contact_url: "공개 연락처", venue_experiences: "공연장 경험", links: "포트폴리오 / 연락 링크",
};
function display(value: unknown, key?: keyof EngineerFieldsValue) {
  if (key === "credits") return (value as EngineerFieldsValue["credits"]).map((item) => [
    item.project || item.artist, projectCategories[item.category ?? "live"], item.featured ? "대표 작업" : "",
    [item.artist, item.venue, item.date].filter(Boolean).join(" · "), item.description,
    `담당 역할: ${item.role}`, item.roleDescription, item.imageUrl ? `사진: ${item.imageUrl}` : "", item.url,
    ...(item.resources ?? []).map((link) => `${link.label}: ${link.url}`),
  ].filter(Boolean).join("\n")).join("\n\n") || "등록된 프로젝트 없음";
  if (key === "services") return offeringReviewText(value as EngineerFieldsValue["services"]);
  if (key === "career_history") return (value as EngineerFieldsValue["career_history"]).map((item) => `${item.role} · ${item.organization} · ${item.type} · ${item.start} — ${item.current ? "현재" : item.end}\n${item.description}\n${item.url}`).join("\n\n") || "등록된 경력 없음";
  if (Array.isArray(value)) return value.map((item) => typeof item === "string" ? item : Object.values(item as Record<string, unknown>).filter(Boolean).join(" · ")).join(" / ") || "입력 없음";
  return value == null || value === "" ? "입력 없음" : String(value);
}

export function EngineerUpdateRequestsPanel({ supabase }: { supabase: SupabaseClient }) {
  const [rows, setRows] = useState<Request[]>([]);
  const { selectedId, select: setSelectedId, notes, setNote, clearNote, notice } = useReviewDraft(supabase, "update");
  const reason = selectedId ? notes[selectedId] ?? "" : "";
 
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const { data, error } = await supabase.from("engineer_profile_updates").select("engineer_id,status,proposed,updated_at,engineers(*)").eq("status", "pending").order("updated_at", { ascending: false });
    if (error) setMessage(error.message); else setRows((data ?? []) as unknown as Request[]);
  }, [supabase]);
  useEffect(() => { void load(); }, [load]);
  const selected = rows.find((item) => item.engineer_id === selectedId);
  const current = selected?.engineers ? normalizeEngineerFields(selected.engineers) : null;
  const proposed = selected ? normalizeEngineerFields({ ...selected.engineers, ...selected.proposed }) : null;
  const changedKeys = current && proposed ? (Object.keys(titles) as (keyof EngineerFieldsValue)[]).filter((key) => JSON.stringify(current[key]) !== JSON.stringify(proposed[key])) : [];
  const imageChanged = selected && selected.engineers?.profile_image_url !== selected.proposed.profile_image_url;
  const review = async (approve: boolean) => {
    if (!selected) return;
    if (!approve && !reason.trim()) { setMessage("반려 사유를 입력하세요."); return; }
    if (approve && proposed) {
      try { validateCredits(proposed.credits); validateEngineerPublication({...proposed, profile_image_url: ("profile_image_url" in selected.proposed ? selected.proposed.profile_image_url : selected.engineers?.profile_image_url) as string | null}); }
      catch (error) { setMessage(error instanceof Error ? error.message : "필수 프로필 항목을 확인해 주세요."); return; }
    }
    setBusy(true); setMessage("");
    const { error } = await supabase.rpc("review_engineer_profile_update", { p_engineer_id: selected.engineer_id, p_approve: approve, p_reason: approve ? null : reason.trim() });
    if (error) setMessage(error.message);
    else { clearNote(selected.engineer_id); setMessage(approve ? "수정 내용을 승인하고 공개 프로필에 반영했습니다." : "수정 요청을 반려했습니다."); setSelectedId(null);  await load(); }
    setBusy(false);
  };
  return <section className="ep-update-review"><header><h2>엔지니어 정보 수정 요청</h2><p>승인 전에는 기존 공개 프로필이 유지됩니다.</p></header>{notice && <p className="draft-notice" role="status">{notice}</p>}{message && <p className="admin-message" role="status">{message}</p>}<div className="ep-review-grid"><div className="ep-review-list">{rows.length ? rows.map((item) => <button type="button" key={item.engineer_id} className={selectedId === item.engineer_id ? "selected" : ""} onClick={() => { setSelectedId(item.engineer_id);  }}><strong>{String(item.engineers?.display_name ?? "엔지니어")}</strong><span>수정 요청 · {new Date(item.updated_at).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" })}</span></button>) : <p className="ep-empty-review">수정 요청이 없습니다.</p>}</div><div className="ep-review-detail">{selected && current && proposed ? <><h3>{current.display_name}님의 변경 내용</h3>{!changedKeys.length && !imageChanged && <p>변경된 항목이 없습니다.</p>}{imageChanged && <section><h3>프로필 사진</h3><div className="ep-image-comparison"><div>현재{typeof selected.engineers?.profile_image_url === "string" && <img src={selected.engineers.profile_image_url} alt="현재 사진" />}</div><div>요청{typeof selected.proposed.profile_image_url === "string" && <img src={selected.proposed.profile_image_url} alt="변경 사진" />}</div></div></section>}{changedKeys.map((key) => <section key={key}><h3>{titles[key]}</h3><p><strong>현재</strong> {display(current[key], key)}</p><p><strong>요청</strong> {display(proposed[key], key)}</p></section>)}<div className="ep-review-actions"><button type="button" disabled={busy} onClick={() => void review(true)}>수정 승인</button><label>반려 사유<textarea value={reason} onChange={(event) => setNote(selected.engineer_id, event.target.value)} placeholder="수정할 수 있도록 사유를 적어주세요." /></label><button type="button" disabled={busy} onClick={() => void review(false)}>반려</button></div></> : <p>수정 요청을 선택하면 변경 내용이 표시됩니다.</p>}</div></div></section>;
}
