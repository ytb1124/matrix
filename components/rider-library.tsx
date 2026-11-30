"use client";
import { useLanguage } from "@/components/language-provider";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, FileText, Plus, RefreshCw } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useSiteAuth } from "@/components/site-auth-provider";
import { emptyRider } from "@/lib/technical-rider";
import { riderRequest } from "@/lib/rider-client";

import { RiderDeleteButton } from "./rider-delete-button";
import { RiderShowOverview } from "@/components/rider-show-overview";
import { emptyPreproduction } from "@/lib/rider-preproduction";
import type { RiderFileEntry, RiderShow } from "@/lib/rider-show-overview";
import page from "@/components/tool-page.module.css";
const roleName = { owner: "소유자", viewer: "보기", editor: "편집" };
const api = "/api/rider-documents";
function message(error: unknown) { return error instanceof Error ? error.message : "라이더를 불러오지 못했습니다."; }

export function RiderLibrary({ venue }: { venue: string }) {
  const { user, loading, supabase } = useSiteAuth();
  const next = "/tools/rider" + (venue ? `?venue=${encodeURIComponent(venue)}` : "");
  return <main className={`${page.shell} rw-library`}>
    <header className={page.heading}>
      <Link href="/toolkit" className={page.back}><ArrowLeft size={16} aria-hidden="true" /> Audio Toolkit</Link>
      <h1>라이더 작업실</h1>
      <p>공연별 무대 배치도, 파트별 장비와 인풋 리스트를 작성하고 팀원과 공유하세요.</p>
    </header>
    {loading ? <p role="status">로그인 상태 확인 중…</p> : user && supabase
      ? <FileList key={user.id} userId={user.id} supabase={supabase} venue={venue} />
      : <section className="rw-guest">
        <div><h2>내 공연 자료</h2><p>로그인하면 내 라이더와 초대받은 라이더를 열 수 있습니다.</p></div>
        <Link className="rw-primary" href={`/login?next=${encodeURIComponent(next)}`}>로그인하고 시작하기 <ArrowRight size={16} aria-hidden="true" /></Link>
      </section>}
  </main>;
}

function FileList({ supabase, venue, userId }: { userId: string; supabase: SupabaseClient; venue: string }) {
  const router = useRouter();
  const { href, locale } = useLanguage();
  const [files, setFiles] = useState<RiderFileEntry[] | null>(null);
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [show, setShow] = useState<RiderShow | null>(null);
  const [group, setGroup] = useState<"owner" | "shared">("owner");
  const [notice, setNotice] = useState("");
  const listRequest = useRef<AbortController | null>(null);
  const titleInput = useRef<HTMLInputElement>(null);
  function addTeam(production: RiderShow) {
    setShow(production);
    titleInput.current?.focus();
  }
  const [pending, setPending] = useState(false);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    listRequest.current = controller;
    const options = { signal: controller.signal };
    riderRequest<{documents: RiderFileEntry[]}>(supabase, api, options, userId)
      .then(result => { if (!controller.signal.aborted) setFiles(result.documents); })
      .catch(reason => { if (!controller.signal.aborted) setError(message(reason)); });
    return () => controller.abort();
  }, [supabase, refresh, userId]);
  async function create(event: FormEvent) {
    event.preventDefault();
    if (pending || !title.trim()) return;
    setPending(true); setError("");
    try {
      const document = {
        ...emptyRider(venue),
        title: title.trim(),
        ...(show ? { date: show.date, preproduction: { ...emptyPreproduction(), productionName: show.title } } : {}),
      };
      const result = await riderRequest<{id:string}>(supabase, api, { method:"POST", body: JSON.stringify({ document }) }, userId);
      router.push(href(`/tools/rider/${encodeURIComponent(result.id)}`));
    } catch (reason) { setError(message(reason)); setPending(false); }
  }
  const owned = files?.filter(file => file.role === "owner") ?? [];
  const shared = files?.filter(file => file.role !== "owner") ?? [];
  const selected = group === "owner" ? owned : shared;
  return <>
    <form className="rw-create" onSubmit={create}>
      {show && <div className="rw-show-selection">
        <p>공연명 <strong>{show.title}</strong> · 공연 날짜 <strong>{show.date}</strong></p>
        <p>새 라이더가 이 공연에 표시됩니다. 팀원에게 공유하려면 문서에서 따로 초대하세요.</p>
        <button type="button" onClick={() => setShow(null)}>공연 선택 해제</button>
      </div>}
      <label htmlFor="rider-title">새 라이더 제목</label><div className="rw-formline">
      <input ref={titleInput} id="rider-title" value={title} onChange={e=>setTitle(e.target.value)} maxLength={120} required placeholder="예: 밴드 이름 또는 공연 제목" />
      <button className="rw-primary" disabled={pending || !title.trim()}><Plus size={16} aria-hidden="true" />{pending ? "만드는 중…" : "라이더 만들기"}</button></div></form>
    {error && <p role="alert">{error}</p>}
    <div className="rw-section-title"><h2>라이더 목록</h2>
      <button type="button" onClick={() => { setError(""); setRefresh(n => n + 1); }}>
        <RefreshCw size={15} aria-hidden="true" />새로고침
      </button>
    </div>
    <p role="status" className="rw-notice">{notice}</p>
    {!files && !error && <p role="status">라이더를 불러오는 중…</p>}
    {files && <>
      <div className="rw-filters" role="group" aria-label="라이더 목록 필터">
        <button type="button" aria-pressed={group === "owner"} onClick={() => setGroup("owner")}>내가 만든 라이더 <span>{owned.length}</span></button>
        <button type="button" aria-pressed={group === "shared"} onClick={() => setGroup("shared")}>초대받은 라이더 <span>{shared.length}</span></button>
      </div>
      {selected.length ? <ul className="rw-files">{selected.map(file => <li key={file.id}>
        <Link href={`/tools/rider/${encodeURIComponent(file.id)}`}>
          <FileText size={20} aria-hidden="true" />
          <div><strong>{file.title || "제목 없는 라이더"}</strong>
            <small>{[file.show?.artist, file.show?.date].filter(Boolean).join(" · ")}</small>
            <span>{roleName[file.role]} · 최근 수정 {new Date(file.updatedAt).toLocaleDateString(locale === "en" ? "en-GB" : "ko-KR", { timeZone: "Asia/Seoul" })}</span>
          </div><ArrowRight size={16} aria-hidden="true" />
        </Link>
        {file.role === "owner" && <RiderDeleteButton id={file.id} title={file.title} supabase={supabase} userId={userId} onDeleted={() => {
          listRequest.current?.abort();
          setFiles(previous => previous?.filter(item => item.id !== file.id) ?? null);
          setNotice("라이더를 삭제했습니다.");
          setRefresh(n => n + 1);
        }} />}
      </li>)}</ul> : <p className="rw-empty">{group === "owner"
        ? "아직 만든 라이더가 없습니다. 위에 제목을 입력해 첫 라이더를 만드세요."
        : "초대받은 라이더가 없습니다. 아래 회원 코드를 팀원에게 보내 초대를 요청하세요."}</p>}
    </>}
    <details className="rw-code"><summary>내 공유용 회원 코드</summary><p>이메일 대신 이 코드를 팀원에게 보내면 초대받을 수 있습니다.</p><input aria-label="내 공유용 회원 코드" readOnly value={`MX-${userId}`} onFocus={e=>e.target.select()} /></details>
    {files && <RiderShowOverview files={files} onAddTeam={addTeam} />}
  </>;
}
