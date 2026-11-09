"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ArrowLeft, ArrowRight, Link2, RefreshCw, Search, ShieldCheck, Users, X } from "lucide-react";
import { formatKst } from "@/lib/date-format";
import { memberRoles, engineerParts, artistTypes, instruments, industryJobs, memberLabels } from "@/lib/member-profile";
import { accountManagementError, accountPageSize, canAssignEngineer, linkStatusLabels, loadAccountPage, normalizeLinkEmail, validateVerification, verificationLabels, type MemberFilter, type AccountPage, type AccountView, type LinkEvent, type LinkRequest, type ManagedEngineer, type ManagedMember, type VerificationMethod } from "@/lib/account-management";

const views: { key: AccountView; label: string }[] = [{ key: "engineers", label: "엔지니어 연결" }, { key: "members", label: "회원 · 카카오 계정" }, { key: "requests", label: "연결 요청" }, { key: "history", label: "처리 이력" }];
const eventLabels = { contact_updated: "연결 이메일 저장", owner_linked: "소유 계정 연결", request_rejected: "연결 요청 반려" };
type Dialog = { kind: "email"; engineer: ManagedEngineer } | { kind: "assign"; engineer: ManagedEngineer } | { kind: "review"; request: LinkRequest; approve: boolean };
function Providers({ values }: { values: string[] }) {
  return <span className="am-badges">{values.length ? values.map((provider) => <span key={provider} className={provider === "kakao" ? "am-kakao" : ""}>{provider === "kakao" ? "카카오" : provider === "email" ? "이메일" : provider}</span>) : <span>연결 없음</span>}</span>;
}

export function AdminAccountManagement({ supabase, initialMemberFilter }: { supabase: SupabaseClient; initialMemberFilter?: MemberFilter }) {
  const [view, setView] = useState<AccountView>(initialMemberFilter ? "members" : "engineers");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<string>(initialMemberFilter ?? "all");
  const [page, setPage] = useState(0);
  const [data, setData] = useState<AccountPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [revision, setRevision] = useState(0);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  useEffect(() => {
    let active = true;
    void loadAccountPage(supabase, view, query, filter, page).then((result) => {
      if (active) { setData(result); setError(""); setLoading(false); }
    }).catch((reason: unknown) => { if (active) { setData(null); setError(accountManagementError(reason)); setLoading(false); } });
    return () => { active = false; };
  }, [supabase, view, query, filter, page, revision]);
  const refresh = () => { setLoading(true); setRevision((value) => value + 1); };
  const navigate = (next: AccountView) => { setView(next); setFilter(next === "requests" ? "pending" : "all"); setPage(0); setData(null); setLoading(true); setError(""); setNotice(""); };
  const filters = view === "engineers" ? [["all", "전체"], ["unlinked", "소유 계정 없음"], ["linked", "연결 완료"]] : view === "members" ? [["all", "전체 회원"], ["today", "신규 가입 · 오늘"], ["recent", "최근 가입 · 7일"], ["kakao", "카카오 연결"], ["admin", "관리자"]] : view === "requests" ? [["pending", "검토 대기"], ["all", "전체 요청"], ["approved", "연결 완료"], ["rejected", "반려"], ["cancelled", "취소"]] : [];
  return <main className="am-panel" aria-busy={loading}>
    <header className="am-heading"><div><p><Users size={14} /> MATRIX ADMIN</p><h1>회원 · 계정 연결</h1><span>기존 엔지니어 프로필과 카카오 회원의 연결을 관리합니다.</span></div><button type="button" onClick={refresh} disabled={loading}><RefreshCw size={15} /> 새로고침</button></header>
    <nav className="am-tabs" aria-label="계정 관리 메뉴">{views.map((item) => <button type="button" key={item.key} aria-current={view === item.key ? "page" : undefined} onClick={() => navigate(item.key)}>{item.label}</button>)}</nav>
    <div className="am-guidance"><ShieldCheck size={19} /><p>기존 이메일 회원은 기존 계정으로 로그인한 뒤 카카오를 연결하면 프로필과 권한을 유지합니다. 이 화면에서는 소유자가 없는 공개 프로필을 본인 확인 후 연결합니다. 이미 다른 회원에 연결된 카카오 계정의 이전은 양쪽 계정을 확인하는 별도 절차가 필요합니다.</p></div>
    <form className="am-toolbar" onSubmit={(event) => { event.preventDefault(); setPage(0); setQuery(search); refresh(); }}>
      <label className="am-search"><Search size={16} /><input aria-label="회원 또는 엔지니어 검색" value={search} maxLength={200} onChange={(event) => setSearch(event.target.value)} placeholder={view === "history" ? "엔지니어, 처리자 또는 사유" : "이름 또는 이메일 검색"} /></label>
      {filters.length > 0 && <select aria-label="연결 상태 필터" value={filter} onChange={(event) => { setFilter(event.target.value); setPage(0); setLoading(true); }}>{filters.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>}
      <button type="submit" disabled={loading}>검색</button>
    </form>
    {notice && <p className="am-notice" role="status">{notice}</p>}
    {error && <p className="am-error" role="alert">{error} <button type="button" onClick={refresh}>다시 시도</button></p>}
    <div className="am-table-wrap">
      {loading ? <p className="am-empty" role="status">계정 정보를 불러오고 있습니다.</p> : !error && data?.items.length ? <table className="am-table"><thead><tr>{(view === "engineers" ? ["엔지니어", "연결 상태", "확인용 이메일", "관리"] : view === "members" ? ["회원", "로그인 수단", "권한 · 프로필", "최근 로그인"] : view === "requests" ? ["연결할 프로필", "요청 회원", "본인 확인 설명", "처리"] : ["시각 · 처리자", "대상 · 작업", "확인 근거", "변경 내용"]).map((heading) => <th key={heading}>{heading}</th>)}</tr></thead><tbody>
        {view === "engineers" && (data.items as ManagedEngineer[]).map((engineer) => <tr key={engineer.id}>
          <td><strong>{engineer.display_name}</strong><small>{engineer.status === "approved" ? "공개 승인" : "공개 승인 전"}</small><a href={`/engineers/${encodeURIComponent(engineer.slug)}`} target="_blank" rel="noreferrer">프로필 보기 ↗</a></td>
          <td>{engineer.owner_id ? <><span className="am-status am-success">연결 완료</span><strong>{engineer.owner_name}</strong><small>{engineer.owner_email || "이메일 미제공"}</small><Providers values={engineer.providers} /><code title={engineer.owner_id}>{engineer.owner_id}</code></> : <><span className="am-status">소유 계정 없음</span><small>본인 확인 후 연결할 수 있습니다.</small></>}{engineer.pending_requests > 0 && <button className="am-text-button" type="button" onClick={() => { navigate("requests"); setSearch(engineer.display_name); setQuery(engineer.display_name); }}>연결 요청 {engineer.pending_requests}건</button>}</td>
          <td><span>{engineer.link_email || "연결용 이메일 미등록"}</span><small>최초 신청: {engineer.applicant_email || "기록 없음"}</small></td>
          <td><div className="am-row-actions"><button type="button" disabled={loading} onClick={() => setDialog({ kind: "email", engineer })}>연결용 이메일</button>{!engineer.owner_id && <button type="button" className="am-primary" disabled={loading || engineer.status !== "approved"} onClick={() => setDialog({ kind: "assign", engineer })}><Link2 size={14} /> 회원 연결</button>}</div></td>
        </tr>)}
        {view === "members" && (data.items as ManagedMember[]).map((member) => <tr key={member.id}>
          <td><strong>{member.display_name}</strong><span>{member.email || "이메일 미제공"}</span>{member.email && <small>{member.email_verified ? "이메일 인증 완료" : "이메일 인증 미완료"}</small>}<code title={member.id}>{member.id}</code></td>
          <td><Providers values={member.providers} />{member.providers.includes("kakao") && !member.email && <small>기존 이메일 계정이 있다면 중복 가입 여부를 확인하세요.</small>}{member.completed_at ? <><strong>{memberLabels(member.roles, memberRoles)}</strong><small>{[memberLabels(member.engineer_parts, engineerParts), memberLabels(member.artist_types, artistTypes), memberLabels(member.instruments, instruments), memberLabels(member.industry_jobs, industryJobs)].filter(Boolean).join(" · ")}</small>{member.other_detail && <small>{member.other_detail}</small>}<small>서비스 알림 동의 {formatKst(member.service_notice_agreed_at)}</small><small>광고·홍보 {member.marketing_agreed_at ? `동의 ${formatKst(member.marketing_agreed_at)}` : "미동의"}</small></> : <small>가입 정보 설정 전</small>}</td>
          <td><span className={`am-status ${member.is_admin ? "am-success" : ""}`}>{member.is_admin ? "관리자" : "일반 회원"}</span><span>{member.engineer_name || "연결된 엔지니어 없음"}</span></td>
          <td>{formatKst(member.last_sign_in_at) || "로그인 기록 없음"}<small>가입 {formatKst(member.created_at)}</small></td>
        </tr>)}
        {view === "requests" && (data.items as LinkRequest[]).map((request) => <tr key={request.id}>
          <td><strong>{request.engineer_name}</strong><small>연결용: {request.link_email || "미등록"}</small><small>최초 신청: {request.applicant_email || "기록 없음"}</small></td>
          <td><strong>{request.display_name}</strong><span>{request.email || "이메일 미제공"}</span><Providers values={request.providers} /><small>{formatKst(request.created_at)}</small></td>
          <td className="am-note">{request.message}{request.review_note && <small>처리 사유: {request.review_note}</small>}</td>
          <td><span className={`am-status ${request.status === "approved" ? "am-success" : ""}`}>{linkStatusLabels[request.status]}</span>{request.status === "pending" && <div className="am-row-actions"><button type="button" className="am-primary" onClick={() => setDialog({ kind: "review", request, approve: true })}>본인 확인 · 연결</button><button type="button" onClick={() => setDialog({ kind: "review", request, approve: false })}>반려</button></div>}</td>
        </tr>)}
        {view === "history" && (data.items as LinkEvent[]).map((event) => <tr key={event.id}>
          <td>{formatKst(event.created_at)}<strong>{event.actor_name}</strong></td><td><strong>{event.engineer_name}</strong><span>{eventLabels[event.action]}</span></td><td className="am-note">{event.method && <small>{verificationLabels[event.method as VerificationMethod] || event.method}</small>}{event.note}</td><td>{event.action === "contact_updated" ? <><small>이전: {String(event.details.before || "미등록")}</small><span>변경: {String(event.details.after || "미등록")}</span></> : event.user_id ? <code>{event.user_id}</code> : "—"}</td>
        </tr>)}
      </tbody></table> : !error && <p className="am-empty">조건에 맞는 {view === "requests" ? "연결 요청이" : view === "history" ? "처리 이력이" : "항목이"} 없습니다.</p>}
    </div>
    <footer className="am-pagination"><span>{data ? `총 ${data.total.toLocaleString("ko-KR")}건 · ${page + 1}페이지` : ""}</span><button type="button" disabled={loading || page === 0} onClick={() => { setPage((value) => value - 1); setLoading(true); }} aria-label="이전 페이지"><ArrowLeft size={15} /></button><button type="button" disabled={loading || !data || (page + 1) * accountPageSize >= data.total} onClick={() => { setPage((value) => value + 1); setLoading(true); }} aria-label="다음 페이지"><ArrowRight size={15} /></button></footer>
    {dialog && <AccountLinkDialog key={dialog.kind === "review" ? `${dialog.request.id}:${dialog.approve}` : `${dialog.kind}:${dialog.engineer.id}`} dialog={dialog} supabase={supabase} onClose={() => setDialog(null)} onSaved={(message) => { setDialog(null); setNotice(message); refresh(); }} />}
  </main>;
}

function AccountLinkDialog({ dialog, supabase, onClose, onSaved }: { dialog: Dialog; supabase: SupabaseClient; onClose: () => void; onSaved: (message: string) => void }) {
  const [email, setEmail] = useState(dialog.kind === "email" ? dialog.engineer.link_email || dialog.engineer.applicant_email || "" : "");
  const [search, setSearch] = useState("");
  const [members, setMembers] = useState<ManagedMember[]>([]);
  const [selected, setSelected] = useState<ManagedMember | null>(null);
  const [method, setMethod] = useState<VerificationMethod>("verified_email");
  const [note, setNote] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [pending, setPending] = useState(false);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");
  const inFlight = useRef(false);
  const dialogRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const element = dialogRef.current;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    element?.querySelector<HTMLElement>("input:not([type=checkbox]):not([type=radio]),textarea,button")?.focus();
    return () => { previous?.focus(); };
  }, []);
  const title = dialog.kind === "email" ? "연결용 이메일 등록" : dialog.kind === "assign" ? "기존 프로필에 회원 연결" : dialog.approve ? "연결 요청 승인" : "연결 요청 반려";
  const approval = dialog.kind === "assign" || (dialog.kind === "review" && dialog.approve);
  const searchVersion = useRef({ value: 0 });
  const findMembers = useCallback(async () => {
    const version = ++searchVersion.current.value;
    setSearching(true); setError(""); setMembers([]); setSelected(null);
    try {
      const result = await loadAccountPage<ManagedMember>(supabase, "members", search, "kakao");
      if (version === searchVersion.current.value) setMembers(result.items);
    } catch (reason) { if (version === searchVersion.current.value) setError(accountManagementError(reason)); }
    finally { if (version === searchVersion.current.value) setSearching(false); }
  }, [supabase, search]);
  useEffect(() => { const sequence = searchVersion.current; return () => { sequence.value++; }; }, []);
  const submit = async () => {
    if (inFlight.current) return;
    inFlight.current = true; setPending(true); setError("");
    try {
      let result;
      if (dialog.kind === "email") {
        const cleaned = normalizeLinkEmail(email);
        if (note.trim().length < 5 || note.trim().length > 1000) throw new Error("이메일 확인 근거를 5~1000자로 입력하세요.");
        result = await supabase.rpc("admin_set_engineer_link_email", { p_engineer_id: dialog.engineer.id, p_email: cleaned, p_note: note.trim() });
      } else if (dialog.kind === "assign") {
        const cleaned = validateVerification(method, note, confirmed);
        if (!selected || !canAssignEngineer(dialog.engineer, selected)) throw new Error("프로필을 소유하지 않은 카카오 회원을 선택하세요.");
        result = await supabase.rpc("admin_link_engineer_account", { p_engineer_id: dialog.engineer.id, p_user_id: selected.id, p_method: method, p_note: cleaned });
      } else {
        const cleaned = dialog.approve ? validateVerification(method, note, confirmed) : note.trim();
        if (cleaned.length < 5 || cleaned.length > 1000) throw new Error("처리 사유를 5~1000자로 입력하세요.");
        result = await supabase.rpc("review_engineer_account_link", { p_request_id: dialog.request.id, p_approve: dialog.approve, p_method: dialog.approve ? method : null, p_note: cleaned });
      }
      if (result.error) throw result.error;
      onSaved(dialog.kind === "email" ? "연결용 이메일과 확인 근거를 저장했습니다." : approval ? "기존 프로필과 회원 계정을 연결했습니다." : "연결 요청을 반려했습니다.");
    } catch (reason) { setError(accountManagementError(reason)); }
    finally { inFlight.current = false; setPending(false); }
  };
  return <div className="am-overlay"><section ref={dialogRef} className="am-dialog" role="dialog" aria-modal="true" aria-labelledby="am-dialog-title" onKeyDown={(event) => {
    if (event.key === "Escape" && !pending) onClose();
    if (event.key !== "Tab") return;
    const fields = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled),input:not(:disabled),textarea:not(:disabled),select:not(:disabled),a[href]")).filter((field) => field.getClientRects().length);
    if (!fields.length) { event.preventDefault(); return; }
    if (event.shiftKey && document.activeElement === fields[0]) { event.preventDefault(); fields.at(-1)?.focus(); }
    else if (!event.shiftKey && document.activeElement === fields.at(-1)) { event.preventDefault(); fields[0].focus(); }
  }}>
    <header><h2 id="am-dialog-title">{title}</h2><button type="button" aria-label="닫기" onClick={onClose} disabled={pending}><X size={19} /></button></header>
    <div className="am-dialog-body"><strong>{dialog.kind === "review" ? dialog.request.engineer_name : dialog.engineer.display_name}</strong>
      {dialog.kind === "email" && <><p>기존 연락처로 확인한 이메일을 저장합니다. 회원의 인증된 이메일과 비교할 때 사용합니다.</p><label>연결용 이메일<input type="email" autoComplete="off" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} disabled={pending} /></label></>}
      {dialog.kind === "assign" && <><p>본인 확인한 회원의 이메일이나 회원 ID를 검색하세요. 카카오가 연결된 회원이 표시됩니다.</p><form className="am-member-search" onSubmit={(event) => { event.preventDefault(); void findMembers(); }}><input aria-label="연결할 카카오 회원 검색" value={search} maxLength={200} onChange={(event) => setSearch(event.target.value)} placeholder="이메일 또는 회원 ID" disabled={pending} autoFocus /><button type="submit" disabled={pending || searching}>{searching ? "검색 중" : "회원 검색"}</button></form><div className="am-member-options">{members.map((member) => <label key={member.id} className={!canAssignEngineer(dialog.engineer, member) ? "am-unavailable" : ""}><input type="radio" name="account" disabled={pending || !canAssignEngineer(dialog.engineer, member)} checked={selected?.id === member.id} onChange={() => { setSelected(member); setConfirmed(false); }} /><span><strong>{member.display_name} {member.is_admin ? "· 관리자" : ""}</strong><small>{member.email || "이메일 미제공"} · {member.email_verified ? "이메일 인증 완료" : "이메일 인증 없음"}</small><code>{member.id}</code>{member.engineer_name && <small>이미 소유한 프로필: {member.engineer_name}</small>}</span></label>)}</div>{members.length === 0 && !searching && <small>검색 결과에서 연결할 회원을 선택하세요. 한 번에 최대 20명을 표시합니다.</small>}</>}
      {dialog.kind === "review" && <div className="am-review-summary"><span>신청 회원: {dialog.request.display_name}</span><span>{dialog.request.email || "이메일 미제공"}</span><code>{dialog.request.user_id}</code><p>{dialog.request.message}</p></div>}
      {approval && <label>본인 확인 방법<select value={method} onChange={(event) => { setMethod(event.target.value as VerificationMethod); setConfirmed(false); }} disabled={pending}>{Object.entries(verificationLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><small>{method === "verified_email" ? "저장된 연결용 이메일과 인증된 회원 이메일을 서버가 비교합니다." : "등록된 연락처로 당사자에게 확인한 날짜와 방법을 기록하세요."}</small></label>}
      <label>{dialog.kind === "review" && !dialog.approve ? "반려 사유" : "확인 근거"}<textarea rows={4} minLength={5} maxLength={1000} value={note} onChange={(event) => setNote(event.target.value)} disabled={pending} placeholder="확인한 연락 방법, 날짜와 처리 근거를 작성하세요." /></label>
      {approval && <label className="am-confirm"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} disabled={pending} />선택한 회원과 기존 프로필이 같은 사람임을 확인했습니다.</label>}
      {error && <p className="am-error" role="alert">{error}</p>}
    </div><footer><button type="button" onClick={onClose} disabled={pending}>취소</button><button type="button" className="am-primary" onClick={() => void submit()} disabled={pending || searching || (approval && !confirmed)}>{pending ? "처리 중…" : dialog.kind === "email" ? "이메일 저장" : approval ? "확인 후 연결" : "반려 처리"}</button></footer>
  </section></div>;
}
