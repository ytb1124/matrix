"use client";
import { useEffect, useState, type FormEvent } from "react";
import { useSiteAuth } from "@/components/site-auth-provider";
import { riderRequest } from "@/lib/rider-client";

type Role = "owner" | "editor" | "viewer";
type Member = { id: string; email: string; role: Role };
export function RiderMembers({ id }: { id: string }) {
  const { supabase, user } = useSiteAuth();
  const userId = user?.id;
  const [members, setMembers] = useState<Member[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("viewer");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const path = `/api/rider-documents/${id}/members`;
  useEffect(() => {
    if (!supabase || !userId) return;
    const controller = new AbortController();
    riderRequest<{members: Member[]}>(supabase, path, {signal:controller.signal}, userId)
      .then(result => { if (!controller.signal.aborted) setMembers(result.members); })
      .catch(() => { if (!controller.signal.aborted) setStatus("공유 목록을 불러오지 못했습니다."); });
    return () => controller.abort();
  }, [supabase, userId, path, reload]);
  async function change(method: "POST" | "DELETE", data: {email: string; role: Role} | {id: string}) {
    if (!supabase || !userId || busy) return;
    setBusy(true);
    try {
      await riderRequest(supabase, path, {method, body: JSON.stringify(data)}, userId);
      setStatus(method === "POST" ? "공유 설정을 저장했습니다. 입력한 정보와 일치하는 회원의 작업실에 표시됩니다." : "공유를 해제했습니다.");
      setEmail(""); setReload(n=>n+1);
    } catch (reason) { setStatus(reason instanceof Error ? reason.message : "공유 설정을 저장하지 못했습니다."); }
    finally { setBusy(false); }
  }
  function invite(e: FormEvent) { e.preventDefault(); void change("POST", {email:email.trim(), role}); }
  return <details className="rw-members rider-no-print"><summary>팀원 공유 관리</summary>
    <p>회원의 확인된 가입 이메일 또는 작업실의 회원 코드로 권한을 지정하세요. 초대받은 팀원은 작업실의 ‘초대받은 라이더’에서 문서를 열 수 있습니다.</p>
    <form onSubmit={invite}><div className="rw-formline">
      <label>팀원의 이메일 또는 회원 코드<input type="text" autoCapitalize="none" spellCheck={false} required value={email} onChange={e=>setEmail(e.target.value)} /></label>
      <label>권한<select value={role} onChange={e=>setRole(e.target.value as Role)}><option value="viewer">보기</option><option value="editor">편집</option></select></label>
      <button disabled={busy || !email.trim()}>공유 적용</button></div></form>
    <ul>{members.filter(m=>m.role !== "owner").map(m=><li key={m.id}><span>{m.email} · {m.role === "editor" ? "편집" : "보기"}</span>
      <button type="button" disabled={busy} aria-label={`${m.email} 공유 해제`} onClick={()=>void change("DELETE",{id:m.id})}>공유 해제</button></li>)}</ul>
    <p role="status">{status}</p>
  </details>;
}
