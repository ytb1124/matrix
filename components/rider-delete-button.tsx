"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  AlertDialog, AlertDialogTrigger, AlertDialogContent, AlertDialogHeader,
  AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { riderRequest } from "@/lib/rider-client";

export function RiderDeleteButton({ id, title, supabase, userId, onDeleted }: {
  id: string; title: string; supabase: SupabaseClient; userId: string; onDeleted: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const name = title.trim() || "제목 없는 라이더";

  async function remove() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await riderRequest(supabase, `/api/rider-documents/${encodeURIComponent(id)}`, { method: "DELETE" }, userId);
      setOpen(false);
      onDeleted();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "라이더를 삭제하지 못했습니다. 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  return <AlertDialog open={open} onOpenChange={next => {
    if (busy) return;
    setError("");
    setOpen(next);
  }}>
    <AlertDialogTrigger asChild>
      <button className="rw-file-delete" type="button" aria-label={`${name} 라이더 삭제`}>
        <Trash2 size={15} aria-hidden="true" /> 삭제
      </button>
    </AlertDialogTrigger>
    <AlertDialogContent className="rw-delete-dialog" onEscapeKeyDown={event => { if (busy) event.preventDefault(); }}>
      <AlertDialogHeader>
        <AlertDialogTitle>라이더를 삭제할까요?</AlertDialogTitle>
        <AlertDialogDescription>
          <strong>{name}</strong> 문서와 첨부한 무대 배치도가 영구 삭제됩니다. 공유받은 팀원도 이 라이더를 열 수 없게 됩니다.
        </AlertDialogDescription>
      </AlertDialogHeader>
      {error && <p role="alert">{error}</p>}
      <AlertDialogFooter>
        <AlertDialogCancel disabled={busy}>취소</AlertDialogCancel>
        <AlertDialogAction variant="destructive" disabled={busy} onClick={event => {
          event.preventDefault();
          void remove();
        }}>{busy ? "삭제 중…" : "라이더 삭제"}</AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>;
}
