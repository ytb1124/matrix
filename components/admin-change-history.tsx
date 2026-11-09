"use client";
import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ArrowRight, History, RefreshCw } from "lucide-react";
import { changeFieldLabel, changeTableLabel, changeValue, loadAdminChanges, type AdminChangeEvent } from "@/lib/admin-change-history";
import { formatAdminIdentity } from "@/lib/admin-identity";
import { formatKst } from "@/lib/date-format";
const operations = { INSERT: "등록", UPDATE: "수정", DELETE: "삭제" };
export function AdminChangeHistory({ supabase, compact = false, onViewAll, refreshKey }: { supabase: SupabaseClient; compact?: boolean; onViewAll?: () => void; refreshKey?: string }) {
  const [events, setEvents] = useState<AdminChangeEvent[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [type, setType] = useState("all");
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState("");
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const size = compact ? 5 : 20;
  useEffect(() => {
    let active = true;
    void loadAdminChanges(supabase, page, size, type, search).then((result) => {
      if (active) { setEvents(result.events); setTotal(result.total); setState("ready"); }
    }).catch(() => { if (active) { setEvents([]); setState("error"); } });
    return () => { active = false; };
  }, [supabase, page, size, type, search, revision, refreshKey]);
  const reload = () => { setState("loading"); setRevision((r) => r + 1); };
  return <section className={`ta-card ta-changes${compact ? " ta-changes-compact" : ""}`} aria-busy={state === "loading"}>
    <div className="ta-card-heading"><div><h2><History size={18} />{compact ? "최근 수정 기록" : "관리자 작업 기록"}</h2><p>관리자 · 변경 시각 · 항목별 변경 전후</p></div>{compact ? <button className="ta-link" onClick={onViewAll}>전체 기록 <ArrowRight size={14} /></button> : <button className="ta-refresh" disabled={state === "loading"} onClick={reload}><RefreshCw size={14} />새로고침</button>}</div>
    {!compact && <form className="ta-history-filters" onSubmit={(event) => { event.preventDefault(); setPage(0); setSearch(draft); reload(); }}><label>대상<select value={type} onChange={(event) => { setType(event.target.value); setPage(0); setState("loading"); }}><option value="all">전체</option><option value="venue">공연장</option><option value="engineer">엔지니어</option></select></label><label>이름 검색<input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="공연장 또는 엔지니어 이름" /></label><button className="ta-refresh" type="submit">검색</button></form>}
    {state !== "ready" ? <div className="ta-empty" role={state === "error" ? "alert" : "status"}><strong>{state === "error" ? "작업 기록을 불러오지 못했습니다." : "작업 기록을 불러오는 중입니다."}</strong>{state === "error" && <button className="ta-link" onClick={reload}>다시 시도</button>}</div> : events.length ? <div className="ta-change-list">{events.map((event) => <article key={event.id} className="ta-change-event"><div className="ta-change-top"><span className="ta-badge">{event.entity_type === "venue" ? "공연장" : "엔지니어"} · {operations[event.operation]}</span><time dateTime={event.changed_at}>{formatKst(event.changed_at)}</time></div><h3>{event.entity_name} <small>{changeTableLabel(event.table_name)}</small></h3><p className="ta-change-actor">{formatAdminIdentity(event.actor_name, event.actor_email)}</p><details><summary>변경 내용 {Object.keys(event.changes).length}개 항목 보기</summary><div className="ta-diff-scroll"><table><thead><tr><th>항목</th><th>변경 전</th><th>변경 후</th></tr></thead><tbody>{Object.entries(event.changes).map(([field, value]) => <tr key={field}><th scope="row">{changeFieldLabel(field)}</th><td><pre>{event.operation === "INSERT" ? "기존 항목 없음" : changeValue(value.before)}</pre></td><td><pre>{event.operation === "DELETE" ? "삭제됨" : changeValue(value.after)}</pre></td></tr>)}</tbody></table></div></details></article>)}</div> : <div className="ta-empty"><History size={26} /><strong>{search || type !== "all" ? "조건에 맞는 기록이 없습니다." : "아직 기록된 변경이 없습니다."}</strong><p>연결 이후 관리자가 저장한 변경부터 자동으로 기록됩니다.</p></div>}
    {!compact && state === "ready" && total > 0 && <nav className="ta-history-pagination" aria-label="작업 기록 페이지"><button disabled={page === 0} onClick={() => { setPage(page - 1); setState("loading"); }}>이전</button><span>{page + 1} / {Math.ceil(total / size)} 페이지 · {total.toLocaleString("ko-KR")}건</span><button disabled={(page + 1) * size >= total} onClick={() => { setPage(page + 1); setState("loading"); }}>다음</button></nav>}
    <div className="ta-card-foot">한국 시간 기준 · 이 기능 연결 후 저장된 변경을 기록합니다. 변경 내용은 펼쳐서 확인할 수 있습니다.</div>
  </section>;
}
