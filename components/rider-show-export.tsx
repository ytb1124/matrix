"use client";
import { useLanguage } from "@/components/language-provider";
import { useEffect, useRef, useState } from "react";
import { useSiteAuth } from "@/components/site-auth-provider";
import { riderFetch, riderRequest } from "@/lib/rider-client";
import { collectRiderShows, type RiderFileEntry, type RiderShow } from "@/lib/rider-show-overview";
import type { RiderDocument, RiderVenue } from "@/lib/technical-rider";

type TeamFile = { id: string; revision: number; plotRevision: number; hasPlot: boolean; document: RiderDocument; venue?: RiderVenue };

export function RiderShowExport({ show }: { show: RiderShow }) {
  const { locale } = useLanguage();
  const { user, supabase } = useSiteAuth();
  const pending = useRef<AbortController | null>(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const userId = user?.id;
  useEffect(() => () => pending.current?.abort(), [userId, show.key]);

  async function download() {
    if (!userId || !supabase || pending.current) return;
    const client = supabase;
    const controller = new AbortController();
    const { signal } = controller;
    pending.current = controller;
    setBusy(true);
    setStatus("공연 자료를 확인하는 중…");
    const changed = "공연 자료 또는 공유 권한이 바뀌었습니다. 목록을 새로고침한 뒤 다시 내려받으세요.";
    async function currentTeams() {
      const result = await riderRequest<{documents: RiderFileEntry[]}>(client, "/api/rider-documents", {signal}, userId);
      return collectRiderShows(result.documents).find(item => item.key === show.key)?.teams ?? [];
    }
    try {
      const current = await currentTeams();
      if (!current.length || current.map(t => t.id).join() !== show.teams.map(t => t.id).join()) throw new Error(changed);
      const {createShowPacketPdf} = await import("@/lib/rider-combined-pdf");
      const fontResponse = await fetch("/fonts/MatrixRiderPDF-Regular.ttf", { signal });
      if (!fontResponse.ok) throw new Error("PDF 글꼴을 불러오지 못했습니다.");
      const font = new Uint8Array(await fontResponse.arrayBuffer());
      const inputs = [];
      const versions = new Map<string, TeamFile>();
      for (const [index, team] of current.entries()) {
        const path = `/api/rider-documents/${encodeURIComponent(team.id)}`;
        const file = await riderRequest<TeamFile>(client, path, { signal, headers: {"x-matrix-include-venue": "1"} }, userId);
        setStatus(`${index+1}/${current.length}팀 셋업시트 준비 중…`);
        let plotBytes: Uint8Array | undefined;
        if (file.hasPlot) {
          const pdf = await riderFetch(client, path + "/plot", { signal }, userId);
          if (pdf.headers.get("x-plot-revision") !== String(file.plotRevision)) throw new Error(changed);
          plotBytes = new Uint8Array(await pdf.arrayBuffer());
        }
        versions.set(team.id, file);
        inputs.push({document: file.document, venue: file.venue, plotBytes});
      }
      const bytes = await createShowPacketPdf(inputs, font, locale);
      // The team order, content and attachment permissions may change during export.
      const latest = await currentTeams();
      if (latest.map(t => t.id).join() !== current.map(t => t.id).join()) throw new Error(changed);
      for (const team of latest) {
        const file = await riderRequest<TeamFile>(client, `/api/rider-documents/${encodeURIComponent(team.id)}`, {signal}, userId);
        const source = versions.get(team.id);
        if (file.revision !== source?.revision || file.plotRevision !== source?.plotRevision) throw new Error(changed);
      }
      if (signal.aborted) return;
      const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "application/pdf" }));
      const link = document.createElement("a");
      link.download = `${show.date} ${show.title.replace(/[\\/:*?"<>|]/g, "-")} ${locale === "en" ? "Setup Sheet" : "셋업시트"}.pdf`;
      link.href = url;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setStatus(`${inputs.length}팀의 셋업시트를 내보냈습니다.`);
    } catch (error) {
      if (!signal.aborted) setStatus(error instanceof Error ? error.message : "PDF를 만들지 못했습니다.");
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        if (!signal.aborted) setBusy(false);
      }
    }
  }
  return <div><button type="button" disabled={busy} onClick={download}>공연 전체 셋업시트 PDF</button>
    {status && <span role="status">{status}</span>}</div>;
}
