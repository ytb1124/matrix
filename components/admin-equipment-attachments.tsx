"use client";

/* eslint-disable react-hooks/set-state-in-effect */
/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useState } from "react";
import { equipmentFileUrl } from "@/lib/equipment-files";
import type { SupabaseClient } from "@supabase/supabase-js";
import { FileText, GripVertical, ImagePlus, Trash2, Upload } from "lucide-react";

type Attachment = {
  id: string;
  venue_id: string;
  storage_path: string;
  public_url: string;
  file_name: string;
  file_type: "pdf" | "image";
  mime_type: string | null;
  sort_order: number;
};

type Props = {
  supabase: SupabaseClient;
  venueId: string;
  onMessage?: (message: string) => void;
};

const bucket = "venue-equipment-files";

function safeFileName(name: string) {
  const extension = name.includes(".") ? `.${name.split(".").pop()}` : "";
  const base = name.replace(/\.[^.]+$/, "").normalize("NFKD").replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
  return `${base || "equipment-file"}${extension.toLowerCase()}`;
}

function normalizeOrder(items: Attachment[]) {
  return items.map((item, index) => ({ ...item, sort_order: index }));
}

export function AdminEquipmentAttachments({ supabase, venueId, onMessage }: Props) {
  const [items, setItems] = useState<Attachment[]>([]);
  const [busy, setBusy] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const result = await supabase
      .from("venue_equipment_attachments")
      .select("id,venue_id,storage_path,public_url,file_name,file_type,mime_type,sort_order")
      .eq("venue_id", venueId)
      .order("sort_order")
      .order("created_at");
    if (result.error) onMessage?.(`음향장비 자료를 불러오지 못했습니다: ${result.error.message}`);
    else setItems(normalizeOrder((result.data ?? []) as Attachment[]));
  }, [onMessage, supabase, venueId]);

  useEffect(() => { void load(); }, [load]);

  const upload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!files.length) return;
    const invalid = files.find((file) => file.type !== "application/pdf" && !file.type.startsWith("image/"));
    if (invalid) {
      onMessage?.("PDF 또는 이미지 파일만 업로드할 수 있습니다.");
      return;
    }
    setBusy(true);
    onMessage?.("음향장비 자료를 업로드하는 중입니다.");
    try {
      for (const [index, file] of files.entries()) {
        const path = `${venueId}/${crypto.randomUUID()}-${safeFileName(file.name)}`;
        const stored = await supabase.storage.from(bucket).upload(path, file, { upsert: false, contentType: file.type || undefined });
        if (stored.error) throw stored.error;
        const publicUrl = supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
        const inserted = await supabase.from("venue_equipment_attachments").insert({
          venue_id: venueId,
          storage_path: path,
          public_url: publicUrl,
          file_name: file.name,
          file_type: file.type === "application/pdf" ? "pdf" : "image",
          mime_type: file.type || null,
          sort_order: items.length + index,
        });
        if (inserted.error) {
          await supabase.storage.from(bucket).remove([path]);
          throw inserted.error;
        }
      }
      await load();
      onMessage?.(`${files.length}개의 음향장비 자료를 추가했습니다.`);
    } catch (error) {
      onMessage?.(`자료 업로드에 실패했습니다: ${error instanceof Error ? error.message : "알 수 없는 오류"}`);
    } finally {
      setBusy(false);
    }
  };

  const saveOrder = async (next: Attachment[]) => {
    const normalized = normalizeOrder(next);
    setItems(normalized);
    setBusy(true);
    const results = await Promise.all(normalized.map((item) => supabase.from("venue_equipment_attachments").update({ sort_order: item.sort_order }).eq("id", item.id)));
    const failed = results.find((result) => result.error);
    if (failed?.error) {
      onMessage?.(`자료 순서를 저장하지 못했습니다: ${failed.error.message}`);
      await load();
    } else onMessage?.("음향장비 자료 순서를 저장했습니다.");
    setBusy(false);
  };

  const drop = (target: Attachment) => {
    if (!draggedId || draggedId === target.id) return;
    const dragged = items.find((item) => item.id === draggedId);
    if (!dragged) return;
    const next = items.filter((item) => item.id !== draggedId);
    next.splice(next.findIndex((item) => item.id === target.id), 0, dragged);
    setDraggedId(null);
    void saveOrder(next);
  };

  const remove = async (item: Attachment) => {
    if (!window.confirm(`“${item.file_name}” 자료를 삭제할까요?`)) return;
    setBusy(true);
    const removed = await supabase.from("venue_equipment_attachments").delete().eq("id", item.id);
    if (removed.error) onMessage?.(`자료 삭제에 실패했습니다: ${removed.error.message}`);
    else {
      await supabase.storage.from(bucket).remove([item.storage_path]);
      await load();
      onMessage?.("음향장비 자료를 삭제했습니다.");
    }
    setBusy(false);
  };

  return (
    <section className="admin-section">
      <h2>음향장비 자료</h2>
      <div className="admin-form-grid">
        <div className="admin-image-toolbar">
          <label className={`image-upload ${busy ? "uploading" : ""}`}>
            <Upload />{busy ? "처리 중" : "PDF·이미지 업로드"}
            <input type="file" accept="application/pdf,image/*" multiple disabled={busy} onChange={(event) => void upload(event)} />
          </label>
          <span>장비 리스트 PDF나 장비표 이미지를 여러 개 올릴 수 있습니다. 끌어서 표시 순서를 바꿀 수 있습니다.</span>
        </div>
        {items.length ? (
          <div className="admin-attachment-list">
            {items.map((item, index) => (
              <div key={item.id} draggable={!busy} className={draggedId === item.id ? "dragging" : ""} onDragStart={() => setDraggedId(item.id)} onDragOver={(event) => event.preventDefault()} onDrop={() => drop(item)}>
                <span className="admin-attachment-grip"><GripVertical />{index + 1}</span>
                {item.file_type === "image" ? <img src={equipmentFileUrl(item.storage_path, item.public_url)} alt="" /> : <span className="admin-attachment-icon"><FileText /></span>}
                <div><strong>{item.file_name}</strong><small>{item.file_type === "pdf" ? "PDF 장비 리스트" : "장비 목록 이미지"}</small></div>
                <a href={equipmentFileUrl(item.storage_path, item.public_url)} target="_blank" rel="noreferrer">미리보기</a>
                <button type="button" onClick={() => void remove(item)} disabled={busy} aria-label={`${item.file_name} 삭제`}><Trash2 /></button>
              </div>
            ))}
          </div>
        ) : <div className="admin-no-image"><ImagePlus />등록된 음향장비 자료가 없습니다.</div>}
      </div>
    </section>
  );
}
