"use client";

import { lazy, Suspense, useEffect, useEffectEvent, useRef, useState } from "react";
import "./rider-plot-attachment.css";

const RiderPlotPreview = lazy(() => import("./rider-plot-preview"));

const PDF_LIMIT = 5 * 1024 * 1024;
export type RiderPlotMetadata = { plotRevision: number; hasPlot: boolean };
export type RiderPlotConnection = {
  documentId: string;
  authorizedFetch: (input: string, init?: RequestInit) => Promise<Response>;
  revision: number;
  hasPlot: boolean;
  onChange: (metadata: RiderPlotMetadata) => void;
  onRefresh: () => void;
};

export function RiderPlotAttachment({ plot, editable }: { plot?: RiderPlotConnection; editable: boolean }) {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [preview, setPreview] = useState<{ address: string; pdf: Blob }>();
  const previewRef = useRef("");
  const fileRef = useRef<HTMLInputElement>(null);
  const requestRef = useRef<AbortController | null>(null);
  const { documentId, revision } = plot ?? {};
  const endpoint = documentId ? `/api/rider-documents/${encodeURIComponent(documentId)}/plot` : "";
  const canEdit = editable && !!plot;

  const hasPlot = !!plot?.hasPlot;
  const loadPreview = useEffectEvent(() => { void request("GET"); });
  useEffect(() => {
    if (hasPlot) loadPreview();
    return () => {
      requestRef.current?.abort();
      requestRef.current = null;
      URL.revokeObjectURL(previewRef.current);
      previewRef.current = "";
    };
  }, [documentId, revision, hasPlot]);

  // Keying the attachment by document and plot revision resets transient preview
  // and cancels requests when the selected file or available content changes.
  async function request(method: "GET" | "POST" | "DELETE", file?: File) {
    if (!plot || requestRef.current) return;
    const controller = new AbortController();
    requestRef.current = controller;
    setBusy(true);
    setStatus("");
    try {
      const headers = new Headers();
      if (method !== "GET") headers.set("x-plot-revision", String(revision));
      if (file) headers.set("Content-Type", "application/pdf");
      const response = await plot.authorizedFetch(endpoint, { method, headers, body: file, signal: controller.signal, cache: "no-store" });
      if (controller.signal.aborted) return;
      if (response.status === 409) {
        setStatus("다른 멤버가 첨부 파일을 변경했습니다. 최신 파일을 확인한 뒤 다시 시도하세요.");
        plot.onRefresh();
        return;
      }
      if (response.status === 401 || response.status === 403 || response.status === 404) {
        setStatus("이 PDF를 열거나 변경할 권한이 없습니다. 문서의 접근 권한을 확인하세요.");
        plot.onRefresh();
        return;
      }
      if (!response.ok) {
        setStatus(response.status === 400 || response.status === 413 || response.status === 415 || response.status === 422
          ? "내보낸 Ridermaker PDF 파일인지 확인하세요. 최대 파일 크기는 5MB입니다."
          : "PDF를 처리하지 못했습니다. 다시 시도하세요.");
        return;
      }
      if (method === "GET") {
        if (response.headers.get("x-plot-revision") !== String(revision)) {
          setStatus("첨부 파일이 변경되었습니다. 최신 파일을 확인한 뒤 다시 열어 주세요.");
          plot.onRefresh();
          return;
        }
        const blob = await response.blob();
        if (controller.signal.aborted) return;
        URL.revokeObjectURL(previewRef.current);
        const address = URL.createObjectURL(blob);
        previewRef.current = address;
        setPreview({ address, pdf: blob });
      } else {
        const metadata: RiderPlotMetadata = await response.json();
        if (controller.signal.aborted) return;
        plot.onChange(metadata);
      }
    } catch {
      if (!controller.signal.aborted) setStatus("PDF에 연결하지 못했습니다. 다시 시도하세요.");
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null;
        setBusy(false);
        setConfirmDelete(false);
      }
    }
  }

  return <section id="rider-plot" className="rider-plot-attachment" aria-label="무대 배치도">
    <div className="rider-plot-controls rider-no-print">
      <h2>무대 배치도</h2>
      <a href="https://ridermaker.com/" target="_blank" rel="noopener noreferrer">Ridermaker 열기 ↗</a>
      {preview && <a download="ridermaker-stage-plot.pdf" href={preview.address}>원본 PDF 다운로드</a>}
      {hasPlot && !preview && !busy && <button type="button" onClick={() => request("GET")}>도면 다시 열기</button>}
      {canEdit && <>
        <input ref={fileRef} hidden type="file" accept="application/pdf,.pdf" onChange={event => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file) return;
          if (file.size > PDF_LIMIT || !/\.pdf$/i.test(file.name)) {
            setStatus("5MB 이하의 PDF를 선택하세요.");
            return;
          }
          void request("POST", file);
        }} />
        <button type="button" disabled={busy} onClick={() => fileRef.current?.click()}>{hasPlot ? "도면 교체" : "도면 PDF 첨부"}</button>
        {plot?.hasPlot && !confirmDelete && <button type="button" disabled={busy} onClick={() => setConfirmDelete(true)}>PDF 삭제</button>}
      </>}
    </div>
    {confirmDelete && <div className="rider-plot-delete rider-no-print">
      <p>첨부한 스테이지 플롯 PDF를 삭제할까요?</p>
      <div className="rider-actions">
        <button type="button" disabled={busy} onClick={() => request("DELETE")}>첨부 PDF 삭제</button>
        <button type="button" disabled={busy} onClick={() => setConfirmDelete(false)}>취소</button>
      </div>
    </div>}
    {!hasPlot && <div className="rider-plot-empty">
      <span>{canEdit ? "악기와 모니터 위치가 표시된 PDF를 첨부하세요. 최대 5MB까지 가능합니다." : "첨부된 무대도가 없습니다."}</span>
    </div>}
    {(status || busy) && <p role="status">{busy ? "PDF를 처리하고 있습니다." : status}</p>}
    {preview && <div className="rider-plot-preview">
      <Suspense fallback={<p role="status">PDF 미리보기를 불러오는 중입니다.</p>}>
        <RiderPlotPreview key={preview.address} pdf={preview.pdf} />
      </Suspense>
    </div>}
  </section>;
}
