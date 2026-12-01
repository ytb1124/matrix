"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Share2 } from "lucide-react";
import { useLanguage } from "@/components/language-provider";
import { useSiteAuth } from "@/components/site-auth-provider";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { riderRequest } from "@/lib/rider-client";
import { RiderCopyButton } from "./rider-copy-button";

type Role = "editor" | "viewer";
type Member = { id: string; email: string; role: Role | "owner" };

export function RiderMembers({ id, canManage }: { id: string; canManage: boolean }) {
  const { href } = useLanguage();
  const { supabase, user } = useSiteAuth();
  const userId = user?.id;
  const [open, setOpen] = useState(false);
  const [members, setMembers] = useState<Member[] | null>(null);
  const [recipient, setRecipient] = useState("");
  const [useCode, setUseCode] = useState(false);
  const [role, setRole] = useState<Role>("viewer");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [listError, setListError] = useState(false);
  const [busy, setBusy] = useState<"POST" | "DELETE" | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [reload, setReload] = useState(0);
  const path = `/api/rider-documents/${encodeURIComponent(id)}/members`;

  useEffect(() => {
    if (!open || !canManage || !supabase || !userId) return;
    const controller = new AbortController();
    riderRequest<{ members: Member[] }>(supabase, path, { signal: controller.signal }, userId)
      .then(result => {
        if (!controller.signal.aborted) setMembers(result.members.filter(member => member.role !== "owner"));
      })
      .catch(() => {
        if (!controller.signal.aborted) setListError(true);
      });
    return () => controller.abort();
  }, [open, canManage, supabase, userId, path, reload]);

  async function change(method: "POST" | "DELETE", data: { email: string; role: Role } | { id: string }) {
    if (!canManage || !supabase || !userId || busy) return;
    setBusy(method);
    setError("");
    setStatus("");
    try {
      await riderRequest(supabase, path, { method, body: JSON.stringify(data) }, userId);
      setStatus(method === "POST" ? "초대 설정을 저장했습니다. 아래 링크를 복사해 팀원에게 보내세요." : "공유를 해제했습니다.");
      if (method === "POST") setRecipient("");
      setListError(false);
      setReload(value => value + 1);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "공유 설정을 저장하지 못했습니다.");
    } finally {
      setBusy(null);
    }
  }

  function invite(event: FormEvent) {
    event.preventDefault();
    const email = recipient.trim();
    if (!email) return;
    if (email.toLowerCase() === user?.email.toLowerCase() || email.toLowerCase() === `mx-${userId}`) {
      setError("팀원의 이메일 또는 회원 코드를 입력해 주세요.");
      setStatus("");
      return;
    }
    void change("POST", { email, role });
  }

  const url = open ? new URL(href(`/tools/rider/${encodeURIComponent(id)}`), window.location.origin).href : "";

  return <Dialog open={open} onOpenChange={next => {
    if (busy) return;
    if (next) {
      setMembers(null);
      setListError(false);
      setStatus("");
      setError("");
    }
    setOpen(next);
  }}>
    <DialogTrigger type="button">
      <Share2 size={16} aria-hidden="true" /> 팀원 공유
    </DialogTrigger>
    <DialogContent className="rw-dialog" onOpenAutoFocus={event => {
      if (!heading.current) return;
      event.preventDefault();
      heading.current.focus();
    }}>
      <DialogHeader>
        <DialogTitle ref={heading} tabIndex={-1}>라이더 공유</DialogTitle>
        <DialogDescription>{canManage
          ? "팀원이 MATRIX에 가입한 뒤, 가입 이메일이나 회원 코드로 접근 권한을 추가하세요."
          : "이미 접근 권한이 있는 팀원에게 링크를 보낼 수 있어요. 새 팀원 초대는 소유자에게 요청하세요."}</DialogDescription>
      </DialogHeader>

      {canManage && <>
        <section className="rw-share-section">
          <h3>공유한 팀원</h3>
          {listError ? <div className="rw-list-error">
            <p role="alert">공유 목록을 불러오지 못했습니다.</p>
            <button type="button" onClick={() => { setListError(false); setReload(value => value + 1); }}>다시 불러오기</button>
          </div> : !members ? <p role="status">공유 목록을 불러오는 중…</p> :
            members.length === 0 ? <p>아직 공유한 팀원이 없어요.</p> : <ul className="rw-share-list">
              {members.map(member => <li key={member.id}>
                <span>{member.email} · {member.role === "editor" ? "편집 가능" : "보기 가능"}</span>
                <button type="button" disabled={Boolean(busy)} aria-label={`${member.email} 공유 해제`}
                  onClick={() => void change("DELETE", { id: member.id })}>해제</button>
              </li>)}
            </ul>}
        </section>
        <form className="rw-share-section" onSubmit={invite}>
          <h3>팀원 초대</h3>
          <div className="rw-share-fields">
            <label>{useCode ? "팀원의 회원 코드" : "팀원의 가입 이메일"}
              <input value={recipient} onChange={event => setRecipient(event.target.value)}
                type={useCode ? "text" : "email"} autoComplete="off" autoCapitalize="none" spellCheck={false}
                placeholder={useCode ? "MX-…" : "name@example.com"} maxLength={useCode ? 39 : 254} disabled={Boolean(busy)} required />
            </label>
            <label>권한
              <select value={role} onChange={event => setRole(event.target.value as Role)} disabled={Boolean(busy)}>
                <option value="viewer">보기 가능</option>
                <option value="editor">편집 가능</option>
              </select>
            </label>
          </div>
          <div className="rw-share-actions">
            <button className="rw-primary" disabled={Boolean(busy) || !recipient.trim()}>
              {busy === "POST" ? "권한 추가 중…" : "접근 권한 추가"}
            </button>
            <button type="button" disabled={Boolean(busy)} onClick={() => {
              setUseCode(value => !value);
              setRecipient("");
              setError("");
            }}>{useCode ? "가입 이메일 사용" : "이메일 대신 회원 코드 사용"}</button>
          </div>
        </form>
        {error && <p className="rw-error" role="alert">{error}</p>}
        <p className="rw-feedback" role="status">{status}</p>
      </>}

      <section className="rw-share-section">
        <h3>링크 보내기</h3>
        {canManage && <p>팀원이 초대받은 계정으로 로그인하면 이 링크에서 라이더를 열 수 있어요.</p>}
        <RiderCopyButton value={url} label="팀원에게 보낼 링크 복사" fieldLabel="라이더 링크"
          success="링크를 복사했습니다. 카카오톡이나 메일로 팀원에게 보내세요." />
      </section>
    </DialogContent>
  </Dialog>;
}
