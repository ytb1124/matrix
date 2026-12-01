"use client";

import { useLanguage } from "@/components/language-provider";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RiderDeleteButton } from "./rider-delete-button";
import { ArrowLeft, Download } from "lucide-react";
import page from "./tool-page.module.css";
import styles from "./private-rider-editor.module.css";
import { useEffect, useRef, useState, type SetStateAction } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useSiteAuth } from "@/components/site-auth-provider";
import { TechnicalRider } from "@/components/technical-rider";
import { RiderMembers } from "@/components/rider-members";
import { RiderCopyButton } from "./rider-copy-button";
import { signOutWithAdminPush } from "@/lib/admin-push-browser";
import { accountAuthError, type SiteAccount } from "@/lib/account-auth";
import { mergeRider, riderValuesEqual } from "@/lib/rider-merge";
import { reconcileRider, withDraft, type PlotMetadata, type RiderEditorState as Editor, type RiderSnapshot as Snapshot } from "@/lib/rider-sync";
import { riderRequest, RiderRequestError } from "@/lib/rider-client";
import type { RiderDocument, RiderVenue } from "@/lib/technical-rider";

function normalized(snapshot: Snapshot): Snapshot {
  return { ...snapshot, document: {
    ...snapshot.document,
    inputs: snapshot.document.inputs.map((item, index) => ({ ...item, id: item.id || `legacy-${index}` })),
  } };
}

function riderPath(id: string) {
  return `/tools/rider/${encodeURIComponent(id)}`;
}

export function PrivateRiderEditor({ id, venues }: { id: string; venues: RiderVenue[] }) {
  const { loading, user, supabase } = useSiteAuth();
  const { href } = useLanguage();
  if (loading) return <main className="rider-shell"><p role="status">계정 확인 중…</p></main>;
  if (!user || !supabase) return <main className={`${page.shell} rw-library`}>
    <header className={page.heading}>
      <Link className={page.back} href="/tools/rider"><ArrowLeft size={16} aria-hidden="true" />라이더 작업실</Link>
      <h1>공유받은 라이더 열기</h1>
      <p>초대받은 계정으로 로그인하면 이 라이더를 열 수 있어요.</p>
    </header>
    <Link className="rw-primary" href={`/login?next=${encodeURIComponent(href(riderPath(id)))}`}>로그인하고 라이더 열기</Link>
  </main>;
  return <DocumentEditor key={`${user.id}:${id}`} id={id} user={user} supabase={supabase} venues={venues} />;
}

function RiderAccessHelp({ id, user, supabase, onRetry }: {
  id: string; user: SiteAccount; supabase: SupabaseClient; onRetry: () => void;
}) {
  const { href } = useLanguage();
  const [switching, setSwitching] = useState(false);
  const [error, setError] = useState("");

  async function switchAccount() {
    if (switching) return;
    setSwitching(true);
    setError("");
    try {
      const { error } = await signOutWithAdminPush(supabase);
      if (error) throw error;
      const next = encodeURIComponent(href(riderPath(id)));
      window.location.assign(href(`/login?next=${next}`));
    } catch (reason) {
      setError(accountAuthError(reason));
      setSwitching(false);
    }
  }

  return <main className={`${page.shell} rw-library`}>
    <header className={page.heading}>
      <Link className={page.back} href="/tools/rider"><ArrowLeft size={16} aria-hidden="true" />라이더 작업실</Link>
      <h1>라이더를 열 수 없어요</h1>
      <p>보낸 사람에게 링크와 초대받은 계정을 확인해 주세요.</p>
    </header>
    <section className="rw-access">
      <h2>현재 로그인한 계정</h2>
      <p>{user.email || user.name}</p>
      <div className="rw-share-actions">
        <button className="rw-primary" type="button" disabled={switching} onClick={onRetry}>권한 다시 확인</button>
        <button type="button" disabled={switching} onClick={switchAccount}>{switching ? "계정 전환 중…" : "다른 계정으로 로그인"}</button>
      </div>
      {error && <p className="rw-error" role="alert">{error}</p>}
    </section>
    <section className="rw-access-code">
      <h2>보낸 사람에게 내 회원 코드 보내기</h2>
      <p>팀원에게 아래 코드를 보내고 접근 권한을 추가해 달라고 요청하세요.</p>
      <RiderCopyButton value={`MX-${user.id}`} label="내 회원 코드 복사" fieldLabel="내 회원 코드"
        success="회원 코드를 복사했습니다. 팀원에게 보내주세요." />
    </section>
  </main>;
}

function DocumentEditor({ id, user, supabase, venues }: {
  id: string; user: SiteAccount; supabase: SupabaseClient; venues: RiderVenue[];
}) {
  const userId = user.id;
  const router = useRouter();
  const { href, t, locale } = useLanguage();
  const [editor, setEditor] = useState<Editor | null>(null);
  const [status, setStatus] = useState("접근 권한 확인 중…");
  const [accessDenied, setAccessDenied] = useState(false);
  const [pdfStatus, setPdfStatus] = useState("");
  const [pdfBusy, setPdfBusy] = useState(false);
  const refresh = useRef<() => void>(() => {});
  const exportAbort = useRef<AbortController | null>(null);
  const current = useRef<Editor | null>(null);
  const lastEdit = useRef(0);

  useEffect(() => {
    let active = true;
    let running = false;
    let denied = false;
    const controller = new AbortController();
    const path = `/api/rider-documents/${encodeURIComponent(id)}`;

    async function request(init?: RequestInit) {
      return normalized(await riderRequest<Snapshot>(supabase, path, { ...init, signal: controller.signal }, userId));
    }

    function display(next: Editor) {
      current.current = next;
      setEditor(next);
    }

    function reconcile(incoming: Snapshot) {
      const next = reconcileRider(current.current, incoming);
      if (next !== current.current) display(next);
    }

    async function tick() {
      if (!active || running || denied || window.document.hidden) return;
      running = true;
      try {
        const previous = current.current;
        const dirty = previous && previous.draft !== previous.base.document;
        if (dirty && !previous.conflict && previous.base.role !== "viewer" && Date.now() - lastEdit.current >= 500) {
          setStatus("저장 중…");
          try {
            const saved = await request({ method: "PATCH", body: JSON.stringify({
              revision: previous.base.revision, document: previous.draft,
            }) });
            if (!active) return;
            const latest = current.current;
            const base = latest && latest.base.plotRevision > saved.plotRevision
              ? { ...saved, plotRevision: latest.base.plotRevision, hasPlot: latest.base.hasPlot }
              : saved;
            const draft = latest?.draft;
            display(withDraft(base, draft && draft !== previous.draft ? draft : saved.document));
          } catch (error) {
            if (!(error instanceof RiderRequestError) || error.status !== 409) throw error;
            const incoming = await request();
            if (active) reconcile(incoming);
          }
        } else {
          const incoming = await request();
          if (active) reconcile(incoming);
        }
        if (active) {
          const displayed = current.current;
          setStatus(displayed?.conflict ? "같은 항목이 동시에 수정되었습니다." :
            displayed?.draft !== displayed?.base.document ? "저장 대기 중…" : "동기화됨");
        }
      } catch (error) {
        if (!active) return;
        denied = error instanceof RiderRequestError && [401, 403, 404, 410].includes(error.status);
        if (denied) {
          setAccessDenied(true);
          current.current = null;
          exportAbort.current?.abort();
          setPdfBusy(false);
          setPdfStatus("");
          setEditor(null);
        }
        setStatus(denied ? "이 문서를 열 권한이 없습니다." : "연결을 확인하는 중입니다. 변경사항은 연결 후 저장됩니다.");
      } finally {
        running = false;
      }
    }

    function forgetCachedDocument(event: PageTransitionEvent) {
      if (!event.persisted) return;
      current.current = null;
      setEditor(null);
      setStatus("접근 권한 확인 중…");
      if (event.type === "pageshow") void tick();
    }

    refresh.current = () => {
      denied = false;
      void tick();
    };
    void tick();
    window.addEventListener("pagehide", forgetCachedDocument);
    window.addEventListener("pageshow", forgetCachedDocument);
    const interval = window.setInterval(tick, 1600);
    window.document.addEventListener("visibilitychange", tick);
    window.addEventListener("focus", tick);
    return () => {
      active = false;
      controller.abort();
      exportAbort.current?.abort();
      window.clearInterval(interval);
      window.removeEventListener("pagehide", forgetCachedDocument);
      window.removeEventListener("pageshow", forgetCachedDocument);
      window.document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("focus", tick);
    };
  }, [id, supabase, userId]);

  useEffect(() => {
    function beforeUnload(event: BeforeUnloadEvent) {
      const previous = current.current;
      if (previous && previous.draft !== previous.base.document) event.preventDefault();
    }
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, []);

  function updateDocument(next: SetStateAction<RiderDocument>) {
    const previous = current.current;
    if (!previous || previous.conflict || previous.base.role === "viewer") return;
    const draft = typeof next === "function" ? next(previous.draft) : next;
    if (riderValuesEqual(previous.draft, draft)) return;
    current.current = withDraft(previous.base, draft);
    lastEdit.current = Date.now();
    setEditor(current.current);
    setStatus(current.current.draft === current.current.base.document ? "동기화됨" : "저장 대기 중…");
  }

  function resolve(preference: "local" | "remote") {
    const previous = current.current;
    if (!previous?.conflict) return;
    const { document } = mergeRider(previous.base.document, previous.draft, previous.conflict.document, preference);
    current.current = withDraft(previous.conflict, document);
    setEditor(current.current);
    setStatus(current.current.draft === current.current.base.document ? "동기화됨" : "저장 대기 중…");
  }

  async function authorizedFetch(path: string, init?: RequestInit) {
    if (path !== `/api/rider-documents/${encodeURIComponent(id)}/plot`) throw new Error("잘못된 첨부 주소입니다.");
    const { data } = await supabase.auth.getSession();
    const session = data.session;
    if (!session || session.user.id !== userId) throw new RiderRequestError(401, "다시 로그인해 주세요.");
    const headers = new Headers(init?.headers);
    headers.set("Authorization", `Bearer ${session.access_token}`);
    return fetch(path, { ...init, headers, cache: "no-store", redirect: "error" });
  }

  function applyPlotMetadata(metadata: PlotMetadata) {
    const previous = current.current;
    if (!previous || previous.base.plotRevision > metadata.plotRevision) return;
    const next = { ...previous, base: { ...previous.base, ...metadata } };
    current.current = next;
    setEditor(next);
  }

  async function downloadCombinedPdf() {
    const previous = current.current;
    if (!previous || previous.conflict || exportAbort.current) return;
    if (previous.draft !== previous.base.document) {
      setPdfStatus("저장 대기 중인 변경이 있습니다. 동기화 후 다시 내려받으세요.");
      return;
    }
    const controller = new AbortController();
    exportAbort.current = controller;
    const { signal } = controller;
    const path = `/api/rider-documents/${encodeURIComponent(id)}`;
    setPdfBusy(true);
    setPdfStatus("PDF 만드는 중…");
    try {
      const latest = await riderRequest<Snapshot>(supabase, path, { signal }, userId);
      if (latest.revision !== previous.base.revision || latest.plotRevision !== previous.base.plotRevision) {
        throw new Error("문서가 업데이트됐습니다. 동기화 후 다시 내려받으세요.");
      }
      const [font, plotResponse, { createCombinedRiderPdf }] = await Promise.all([
        fetch("/fonts/MatrixRiderPDF-Regular.ttf", { signal }).then(response => {
          if (!response.ok) throw new Error("PDF 글꼴을 불러오지 못했습니다.");
          return response.arrayBuffer();
        }),
        latest.hasPlot ? authorizedFetch(`${path}/plot`, { signal }) : null,
        import("@/lib/rider-combined-pdf"),
      ]);
      if (plotResponse && (!plotResponse.ok || plotResponse.headers.get("x-plot-revision") !== String(latest.plotRevision))) {
        throw new Error("첨부 파일이 변경됐거나 접근할 수 없습니다. 동기화 후 다시 내려받으세요.");
      }
      const plot = plotResponse ? new Uint8Array(await plotResponse.arrayBuffer()) : undefined;
      const bytes = await createCombinedRiderPdf(latest.document, venues.find(venue => venue.slug === latest.document.venue), new Uint8Array(font), plot, locale);
      // Recheck access and both revisions after composing the PDF.
      const confirmed = await riderRequest<Snapshot>(supabase, path, { signal }, userId);
      const now = current.current;
      if (!now || now.conflict || now.draft !== now.base.document
        || confirmed.revision !== latest.revision || confirmed.plotRevision !== latest.plotRevision) {
        throw new Error("문서가 업데이트됐습니다. 동기화 후 다시 내려받으세요.");
      }
      if (signal.aborted) return;
      const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "application/pdf" }));
      const link = window.document.createElement("a");
      link.href = url;
      const filename = latest.document.title.trim().replace(/[\/\\:*?"<>|]/g, "-").slice(0, 80) || t("MATRIX 라이더");
      link.download = `${filename}.pdf`;
      window.document.documentElement.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setPdfStatus("PDF를 다운로드했습니다.");
    } catch (error) {
      if (!signal.aborted) {
        refresh.current();
        setPdfStatus(error instanceof RiderRequestError ? error.message :
          error instanceof Error && /[가-힣]/.test(error.message) ? error.message :
            "PDF를 만들지 못했습니다. 스테이지 플롯 파일과 문서 권한을 확인해 주세요.");
      }
    } finally {
      exportAbort.current = null;
      if (!signal.aborted) setPdfBusy(false);
    }
  }

  if (accessDenied) return <RiderAccessHelp id={id} user={user} supabase={supabase} onRetry={() => {
    setAccessDenied(false);
    setStatus("접근 권한 확인 중…");
    refresh.current();
  }} />;

  const conflicts = editor?.conflict
    ? mergeRider(editor.base.document, editor.draft, editor.conflict.document).details
    : [];
  return <>
    <div className="rider-shell rider-workspace-toolbar rider-no-print">
      <Link className={page.back} href="/tools/rider" onClick={event => {
        if (editor && editor.draft !== editor.base.document && !window.confirm(t("저장 대기 중인 변경을 두고 나갈까요?"))) event.preventDefault();
      }}><ArrowLeft size={16} aria-hidden="true" />내 라이더</Link>
      <p role="status">{status}</p>
      {editor && <>
        <RiderMembers id={id} canManage={editor.base.role === "owner"} />
        <button className="rider-export" disabled={pdfBusy || Boolean(editor.conflict) || editor.draft !== editor.base.document}
          onClick={downloadCombinedPdf}>
          <Download size={16} aria-hidden="true" />
          {editor.base.hasPlot ? "라이더 + 스테이지 플롯 PDF" : "라이더 PDF"}
        </button>
        {pdfStatus && <p role="status">{pdfStatus}</p>}
      </>}
      {editor?.base.role === "owner" && <>
        <RiderDeleteButton id={id} title={editor.draft.title} supabase={supabase} userId={userId} onDeleted={() => {
          current.current = null;
          setEditor(null);
          exportAbort.current?.abort();
          router.replace(href("/tools/rider"));
        }} />
      </>}
      {editor?.base.role === "viewer" && <p>보기 권한</p>}
      {editor?.conflict && <section className={styles.conflicts} aria-labelledby="rider-conflict-heading">
        <h2 id="rider-conflict-heading">동시에 수정된 항목 {conflicts.length}개</h2>
        <p>값을 비교한 뒤 적용할 수정본을 선택하세요. 겹치지 않는 항목은 함께 반영됩니다.</p>
        <ul>
          {conflicts.map(({ label, local, remote }, index) => <li key={index}>
            <h3>{label}</h3>
            <dl>
              <div><dt>내 수정</dt><dd>{local}</dd></div>
              <div><dt>팀원 수정</dt><dd>{remote}</dd></div>
            </dl>
          </li>)}
        </ul>
        <div className="rider-actions">
          <button onClick={() => resolve("local")}>겹치는 항목에 내 수정 적용</button>
          <button onClick={() => resolve("remote")}>겹치는 항목에 팀원 수정 적용</button>
        </div>
      </section>}
    </div>
    {editor && <TechnicalRider venues={venues} document={editor.draft} updateDocument={updateDocument}
      ready={editor.base.role !== "viewer" && !editor.conflict} printReady={!editor.conflict}
      plot={{ documentId: id, revision: editor.base.plotRevision, hasPlot: editor.base.hasPlot,
        authorizedFetch, onChange: applyPlotMetadata, onRefresh: () => refresh.current() }} />}
  </>;
}
