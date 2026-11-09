"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { protectUnsavedDraft, readDraft, writeDraft } from "@/lib/browser-draft";

// Resolve the account before reading any private form backup.
export function useDraftOwner(supabase: SupabaseClient | null) {
  const [owner, setOwner] = useState<string | null>(null);
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    void supabase.auth.getSession().then(({ data }) => { if (active) setOwner(data.session?.user.id ?? null); });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => { if (active) setOwner(session?.user.id ?? null); });
    return () => { active = false; data.subscription.unsubscribe(); };
  }, [supabase]);
  return owner;
}

export function useDraftStorage<T>(key: string | null, protectNavigation = false) {
  const [notice, setNotice] = useState<{ key: string; text: string } | null>(null);
  const dirtyKey = useRef<string | null>(null);
  useEffect(() => {
    if (!key || !protectNavigation) return;
    return protectUnsavedDraft(window, () => dirtyKey.current === key);
  }, [key, protectNavigation]);
  const restore = useCallback((fallback: T): T => {
    if (!key) return fallback;
    try {
      const draft = readDraft(window.localStorage, key, fallback);
      dirtyKey.current = draft.restored ? key : null;
      setNotice({ key, text: draft.restored ? "이 브라우저에 임시저장된 내용을 복원했습니다." : "작성 내용은 이 브라우저에 자동 임시저장됩니다." });
      return draft.value;
    } catch {
      setNotice({ key, text: "브라우저 임시저장을 사용할 수 없습니다. 페이지를 떠나기 전에 저장해 주세요." });
      return fallback;
    }
  }, [key]);
  // Call directly from input handlers, so an immediate refresh cannot beat a timer.
  const backup = useCallback((value: T) => {
    if (!key) return;
    // Keep the leave warning even if local storage is blocked or full.
    dirtyKey.current = key;
    try {
      writeDraft(window.localStorage, key, value);
      setNotice({ key, text: "이 브라우저에 자동 임시저장했습니다. 반영하려면 저장 또는 제출해 주세요." });
    } catch {
      setNotice({ key, text: "자동 임시저장에 실패했습니다. 페이지를 떠나기 전에 저장해 주세요." });
    }
  }, [key]);
  const clear = useCallback(() => {
    if (!key) return;
    if (dirtyKey.current === key) dirtyKey.current = null;
    try { window.localStorage.removeItem(key); setNotice(null); }
    catch { setNotice({ key, text: "임시저장을 정리하지 못했습니다. 브라우저 저장 설정을 확인해 주세요." }); }
  }, [key]);
  return { restore, backup, clear, notice: notice?.key === key ? notice.text : "" };
}

// Preserve review notes and the selected request across refreshes.
export function useReviewDraft(supabase: SupabaseClient, kind: string) {
  const owner = useDraftOwner(supabase);
  const [value, setValue] = useState<{ selectedId: string; notes: Record<string, string> }>({ selectedId: "", notes: {} });
  const current = useRef(value);
  const { restore, backup, notice } = useDraftStorage<typeof value>(owner ? `matrix:review:v1:${encodeURIComponent("matrix")}:${owner}:${kind}` : null);
  useEffect(() => {
    const restored = restore({ selectedId: "", notes: {} });
    current.current = restored;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setValue(restored);
  }, [restore]);
  const update = (next: typeof value) => { current.current = next; setValue(next); backup(next); };
  const select = (id: string | null) => update({ ...current.current, selectedId: id ?? "" });
  const setNote = (id: string, note: string) => update({ ...current.current, notes: { ...current.current.notes, [id]: note } });
  const clearNote = (id: string) => { const notes = { ...current.current.notes }; delete notes[id]; update({ ...current.current, notes }); };
  return { selectedId: value.selectedId || null, select, notes: value.notes, setNote, clearNote, notice };
}
