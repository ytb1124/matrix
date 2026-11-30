"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

export default function RiderPlotPreview({ pdf }: { pdf: Blob }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [document, setDocument] = useState<PDFDocumentProxy>();
  const [page, setPage] = useState(1);
  const [loadError, setLoadError] = useState(false);
  const [renderError, setRenderError] = useState(false);

  useEffect(() => {
    let active = true;
    let destroy: (() => Promise<void>) | undefined;
    void (async () => {
      try {
        const [pdfjs, bytes] = await Promise.all([import("pdfjs-dist"), pdf.arrayBuffer()]);
        if (!active) return;
        pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
        const task = pdfjs.getDocument({
          data: bytes,
          maxImageSize: 16_000_000,
          useWasm: false,
          enableXfa: false,
          useSystemFonts: true,
        });
        destroy = () => task.destroy();
        const loaded = await task.promise;
        if (active) setDocument(loaded);
      } catch {
        if (active) setLoadError(true);
      }
    })();
    return () => {
      active = false;
      void destroy?.().catch(() => {});
    };
  }, [pdf]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!document || !canvas) return;
    let active = true;
    let cancel: (() => void) | undefined;
    void (async () => {
      try {
        const current = await document.getPage(page);
        if (!active) return;
        const unscaled = current.getViewport({ scale: 1 });
        const viewport = current.getViewport({ scale: Math.min(2, 1400 / Math.max(unscaled.width, unscaled.height)) });
        canvas.width = Math.max(1, Math.ceil(viewport.width));
        canvas.height = Math.max(1, Math.ceil(viewport.height));
        const rendering = current.render({ canvas, viewport });
        cancel = () => rendering.cancel();
        await rendering.promise;
        if (active) setRenderError(false);
      } catch {
        if (active) setRenderError(true);
      }
    })();
    return () => {
      active = false;
      cancel?.();
    };
  }, [document, page]);

  if (loadError) return <p role="status">PDF 미리보기를 열 수 없습니다. 원본 PDF를 다운로드해 확인하세요.</p>;
  if (!document) return <p role="status">PDF 미리보기를 불러오는 중입니다.</p>;
  return <>
    {document.numPages > 1 && <div className="rider-actions rider-plot-pagination">
      <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>이전 쪽</button>
      <span aria-live="polite">{page} / {document.numPages}쪽</span>
      <button type="button" disabled={page >= document.numPages} onClick={() => setPage(page + 1)}>다음 쪽</button>
    </div>}
    {renderError && <p role="status">이 페이지를 표시할 수 없습니다. 원본 PDF를 다운로드해 확인하세요.</p>}
    <canvas ref={canvasRef} aria-label={`Ridermaker 스테이지 플롯 ${page}쪽`} hidden={renderError} />
  </>;
}
