"use client";
import { useLanguage } from "@/components/language-provider";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, CirclePlay, FileText, Plus, RefreshCw } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { RiderCopyButton } from "./rider-copy-button";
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
  const { href, locale } = useLanguage();
  const next = href("/tools/rider" + (venue ? `?venue=${encodeURIComponent(venue)}` : ""));
  return <main className={`${page.shell} rw-library`}>
    <header className={page.heading}>
      <Link href="/toolkit" className={page.back}><ArrowLeft size={16} aria-hidden="true" /> Audio Toolkit</Link>
      <h1>라이더 작업실</h1>
      <p>공연에 보낼 라이더를 만들거나 팀원이 공유한 라이더를 열어보세요.</p>
      <details id="rider-tutorial" className="rw-tutorial">
        <summary><CirclePlay size={18} aria-hidden="true" />라이더 만들기·공유 영상 보기</summary>
        <video aria-label="라이더 작업실 튜토리얼" width={1600} height={900} controls playsInline preload="none"
          poster="/files/rider-workspace/tutorial-poster.webp">
          <source src="/files/rider-workspace/tutorial.mp4" type="video/mp4" />
          <track kind="captions" src="/files/rider-workspace/tutorial.ko.vtt" srcLang="ko" label="한국어" default={locale === "ko"} />
          <track kind="subtitles" src="/files/rider-workspace/tutorial.en.vtt" srcLang="en" label="English" default={locale === "en"} />
          <a href="/files/rider-workspace/tutorial.mp4">튜토리얼 영상 열기</a>
        </video>
      </details>
    </header>
    {loading ? <p role="status">로그인 상태 확인 중…</p> : user && supabase
      ? <FileList key={user.id} userId={user.id} supabase={supabase} venue={venue} />
      : <section className="rw-guest">
        <div><h2>로그인해서 작업실 열기</h2><p>팀원이 공유한 라이더가 있다면 초대받은 계정으로 로그인하세요.</p></div>
        <Link className="rw-primary" href={`/login?next=${encodeURIComponent(next)}`}>로그인하고 시작하기 <ArrowRight size={16} aria-hidden="true" /></Link>
      </section>}
  </main>;
}

function FileList({ supabase, venue, userId }: { userId: string; supabase: SupabaseClient; venue: string }) {
  const router = useRouter();
  const { href, locale } = useLanguage();
  const [files, setFiles] = useState<RiderFileEntry[] | null>(null);
  const [listError, setListError] = useState("");
  const [createError, setCreateError] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [show, setShow] = useState<RiderShow | null>(null);
  const [group, setGroup] = useState<"owner" | "shared" | null>(null);
  const [notice, setNotice] = useState("");
  const listRequest = useRef<AbortController | null>(null);
  const createOpener = useRef<HTMLElement | null>(null);
  function addTeam(production: RiderShow, opener: HTMLButtonElement) {
    setShow(production);
    createOpener.current = opener;
    setCreateError("");
    setCreateOpen(true);
  }
  const [pending, setPending] = useState(false);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    listRequest.current = controller;
    const options = { signal: controller.signal };
    riderRequest<{documents: RiderFileEntry[]}>(supabase, api, options, userId)
      .then(result => { if (!controller.signal.aborted) setFiles(result.documents); })
      .catch(reason => { if (!controller.signal.aborted) setListError(message(reason)); });
    return () => controller.abort();
  }, [supabase, refresh, userId]);
  async function create(event: FormEvent) {
    event.preventDefault();
    if (pending || !title.trim()) return;
    setPending(true);
    setCreateError("");
    try {
      const document = {
        ...emptyRider(venue),
        title: title.trim(),
        ...(show ? { date: show.date, preproduction: { ...emptyPreproduction(), productionName: show.title } } : {}),
      };
      const result = await riderRequest<{id:string}>(supabase, api, { method:"POST", body: JSON.stringify({ document }) }, userId);
      router.push(href(`/tools/rider/${encodeURIComponent(result.id)}`));
    } catch (reason) {
      setCreateError(reason instanceof Error ? reason.message : "라이더를 만들지 못했습니다.");
      setPending(false);
    }
  }
  const owned = files?.filter(file => file.role === "owner") ?? [];
  const shared = files?.filter(file => file.role !== "owner") ?? [];
  function reloadFiles() {
    setListError("");
    setRefresh(value => value + 1);
  }

  const selectedGroup = group ?? (shared.length && !owned.length ? "shared" : "owner");
  const selected = selectedGroup === "owner" ? owned : shared;

  return <>
    <div className="rw-section-title">
      <h2>라이더 목록</h2>
      <Dialog open={createOpen} onOpenChange={open => {
        if (pending) return;
        setCreateOpen(open);
        setCreateError("");
        if (open) setShow(null);
      }}>
        <DialogTrigger type="button" className="rw-primary">
          <Plus size={16} aria-hidden="true" />
          {files?.length === 0 ? "첫 라이더 만들기" : "새 라이더 만들기"}
        </DialogTrigger>
        <DialogContent className="rw-dialog" onCloseAutoFocus={event => {
          if (createOpener.current?.isConnected) {
            event.preventDefault();
            createOpener.current.focus();
          }
          createOpener.current = null;
        }}>
          <DialogHeader>
            <DialogTitle>{show ? "공연에 팀 라이더 추가" : "새 라이더 만들기"}</DialogTitle>
            <DialogDescription>
              {show ? <><strong>{show.title}</strong> · {show.date}</> : "목록에서 다시 찾기 쉬운 제목을 적어 주세요."}
            </DialogDescription>
          </DialogHeader>
          <form className="rw-create-form" onSubmit={create}>
            <label htmlFor="rider-title">라이더 제목</label>
            <input id="rider-title" value={title} onChange={event => setTitle(event.target.value)}
              maxLength={120} required disabled={pending} placeholder="예: 밴드 이름 또는 공연 제목" />
            {createError && <p className="rw-error" role="alert">{createError}</p>}
            <button className="rw-primary" disabled={pending || !title.trim()}>{pending ? "만드는 중…" : "만들고 열기"}</button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
    <p role="status" className="rw-notice">{notice}</p>
    {listError && <div className="rw-list-error">
      <p role="alert">{listError}</p>
      <button type="button" onClick={reloadFiles}>
        <RefreshCw size={15} aria-hidden="true" /> 다시 불러오기
      </button>
    </div>}
    {!files && !listError && <p role="status">라이더를 불러오는 중…</p>}
    {files && <>
      <div className="rw-filters" role="group" aria-label="라이더 목록 필터">
        <button type="button" aria-pressed={selectedGroup === "owner"} onClick={() => setGroup("owner")}>내가 만든 라이더 <span>{owned.length}</span></button>
        <button type="button" aria-pressed={selectedGroup === "shared"} onClick={() => setGroup("shared")}>나에게 공유된 라이더 <span>{shared.length}</span></button>
        {!listError && <button className="rw-reload" type="button" onClick={reloadFiles}>
          <RefreshCw size={15} aria-hidden="true" /> 다시 불러오기
        </button>}
      </div>
      {selected.length ? <ul className="rw-files">{selected.map(file => <li key={file.id}>
        <Link href={`/tools/rider/${encodeURIComponent(file.id)}`}>
          <FileText size={20} aria-hidden="true" />
          <div><strong>{file.title || "제목 없는 라이더"}</strong>
            <small>{[file.show?.artist, file.show?.date].filter(Boolean).join(" · ")}</small>
            <span>{roleName[file.role]} · 최근 수정 {new Date(file.updatedAt).toLocaleDateString(locale === "en" ? "en-GB" : "ko-KR", { timeZone: "Asia/Seoul" })}</span>
          </div><span className="rw-file-open">열기 <ArrowRight size={16} aria-hidden="true" /></span>
        </Link>
        {file.role === "owner" && <RiderDeleteButton id={file.id} title={file.title} supabase={supabase} userId={userId} onDeleted={() => {
          listRequest.current?.abort();
          setFiles(previous => previous?.filter(item => item.id !== file.id) ?? null);
          setNotice("라이더를 삭제했습니다.");
          reloadFiles();
        }} />}
      </li>)}</ul> : <p className="rw-empty">{selectedGroup === "owner"
        ? "아직 만든 라이더가 없어요. 위 버튼으로 첫 라이더를 만들어 보세요."
        : "공유받은 라이더가 없어요. 팀원에게 가입 이메일이나 아래 회원 코드를 알려주세요."}</p>}
    </>}
    <details className="rw-code">
      <summary>초대에 사용할 내 회원 코드</summary>
      <p>팀원이 내 가입 이메일을 모를 때 이 코드를 보내주세요.</p>
      <RiderCopyButton value={`MX-${userId}`} label="내 회원 코드 복사" fieldLabel="내 회원 코드" success="회원 코드를 복사했습니다. 팀원에게 보내주세요." />
    </details>
    {files && <RiderShowOverview files={files} onAddTeam={addTeam} />}
  </>;
}
