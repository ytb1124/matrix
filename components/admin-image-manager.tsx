"use client";

/* eslint-disable react-hooks/set-state-in-effect */

/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { GripVertical, ImagePlus, Star, Trash2 } from "lucide-react";
import { prepareImageUpload } from "@/lib/prepare-image-upload";

type VenueImage = { id: string; venue_id: string; storage_path: string; public_url: string; alt_text: string | null; sort_order: number };
type Props = { supabase: SupabaseClient; venueId: string; bucket?: string; title?: string; onMessage?: (message: string) => void };

function fileName(name: string) {
  const cleaned = name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
  return cleaned || "image";
}

function orderImages(images: VenueImage[]) {
  return images.map((image, index) => ({ ...image, sort_order: index }));
}

export function AdminImageManager({ supabase, venueId, bucket = "venue-images", title = "이미지 관리", onMessage }: Props) {
  const [images, setImages] = useState<VenueImage[]>([]);
  const [busy, setBusy] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const replaceInput = useRef<HTMLInputElement | null>(null);
  const replaceTarget = useRef<VenueImage | null>(null);

  const load = useCallback(async () => {
    const result = await supabase.from("venue_images").select("id,venue_id,storage_path,public_url,alt_text,sort_order").eq("venue_id", venueId).order("sort_order").order("created_at");
    if (result.error) onMessage?.(`이미지 목록을 불러오지 못했습니다: ${result.error.message}`);
    else setImages(orderImages((result.data ?? []) as VenueImage[]));
  }, [onMessage, supabase, venueId]);

  useEffect(() => { void load(); }, [load]);

  const uploadOne = async (file: File, pathPrefix: string) => {
    const prepared = await prepareImageUpload(file, bucket === "venue-images" ? 1600 : 800);
    const path = `${pathPrefix}/${crypto.randomUUID()}-${fileName(prepared.name)}`;
    const upload = await supabase.storage.from(bucket).upload(path, prepared, { upsert: false, contentType: prepared.type });
    if (upload.error) throw upload.error;
    const publicUrl = supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
    return { path, publicUrl };
  };

  const upload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []); event.target.value = "";
    if (!files.length) return;
    setBusy(true); onMessage?.(bucket === "venue-images" ? "공연장 사진을 업로드하는 중입니다." : "프로필 사진을 업로드하는 중입니다.");
    try {
      for (const [index, file] of files.entries()) {
        const uploaded = await uploadOne(file, `${venueId}`);
        const result = await supabase.from("venue_images").insert({ venue_id: venueId, storage_path: uploaded.path, public_url: uploaded.publicUrl, sort_order: images.length + index }).select("id,venue_id,storage_path,public_url,alt_text,sort_order").single();
        if (result.error) throw result.error;
      }
      await load(); onMessage?.(`${files.length}장의 사진을 추가했습니다.`);
    } catch (error) { onMessage?.(`이미지 업로드에 실패했습니다: ${error instanceof Error ? error.message : "알 수 없는 오류"}`); }
    finally { setBusy(false); }
  };

  const replace = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]; event.target.value = "";
    const target = replaceTarget.current; replaceTarget.current = null;
    if (!file || !target) return;
    setBusy(true);
    try {
      const uploaded = await uploadOne(file, venueId);
      const update = await supabase.from("venue_images").update({ storage_path: uploaded.path, public_url: uploaded.publicUrl }).eq("id", target.id);
      if (update.error) throw update.error;
      await supabase.storage.from(bucket).remove([target.storage_path]);
      await load(); onMessage?.("사진을 교체했습니다.");
    } catch (error) { onMessage?.(`이미지 교체에 실패했습니다: ${error instanceof Error ? error.message : "알 수 없는 오류"}`); }
    finally { setBusy(false); }
  };

  const saveOrder = async (next: VenueImage[], message = "사진 순서를 저장했습니다.") => {
    const normalized = orderImages(next); setImages(normalized); setBusy(true);
    const results = await Promise.all(normalized.map((image) => supabase.from("venue_images").update({ sort_order: image.sort_order }).eq("id", image.id)));
    const failed = results.find((result) => result.error);
    if (failed?.error) { onMessage?.(`사진 순서를 저장하지 못했습니다: ${failed.error.message}`); await load(); }
    else onMessage?.(message);
    setBusy(false);
  };

  const makePrimary = (image: VenueImage) => void saveOrder([image, ...images.filter((item) => item.id !== image.id)], "대표 사진을 변경했습니다.");
  const remove = async (image: VenueImage) => {
    if (!window.confirm("이 사진을 삭제할까요?")) return;
    setBusy(true);
    const row = await supabase.from("venue_images").delete().eq("id", image.id);
    if (row.error) { onMessage?.(`사진 삭제에 실패했습니다: ${row.error.message}`); setBusy(false); return; }
    await supabase.storage.from(bucket).remove([image.storage_path]);
    await load(); onMessage?.("사진을 삭제했습니다."); setBusy(false);
  };

  const drop = (target: VenueImage) => {
    if (!draggedId || draggedId === target.id) return;
    const dragged = images.find((image) => image.id === draggedId); if (!dragged) return;
    const remaining = images.filter((image) => image.id !== draggedId); const index = remaining.findIndex((image) => image.id === target.id); remaining.splice(index, 0, dragged); setDraggedId(null); void saveOrder(remaining, "Drag & Drop 순서를 저장했습니다.");
  };

  return <section className="admin-section"><h2>{title}</h2><div className="admin-form-grid"><div className="admin-image-toolbar"><label className={`image-upload ${busy ? "uploading" : ""}`}><ImagePlus />{busy ? "처리 중" : "사진 여러 장 업로드"}<input type="file" accept="image/*" multiple disabled={busy} onChange={(event) => void upload(event)} /></label><span>대표 사진은 첫 번째 사진입니다. 카드를 끌어 순서를 바꾸면 즉시 저장됩니다.</span></div>{images.length ? <div className="admin-images">{images.map((image, index) => <div key={image.id} className={`admin-image-card ${draggedId === image.id ? "dragging" : ""}`} draggable={!busy} onDragStart={() => setDraggedId(image.id)} onDragOver={(event) => event.preventDefault()} onDrop={() => drop(image)}><img src={image.public_url} alt={image.alt_text || `사진 ${index + 1}`} /><span className="admin-image-number">{index + 1}</span><span className="admin-image-drag"><GripVertical />끌어서 이동</span><button type="button" className="admin-image-primary" onClick={() => makePrimary(image)} disabled={busy}>{index === 0 ? <><Star />대표 사진</> : "대표로 지정"}</button><button type="button" className="admin-image-delete" onClick={() => void remove(image)} disabled={busy} aria-label="사진 삭제"><Trash2 /></button><button type="button" className="admin-image-replace" onClick={() => { replaceTarget.current = image; replaceInput.current?.click(); }} disabled={busy}>교체</button></div>)}</div> : <div className="admin-no-image"><ImagePlus />등록된 사진이 없습니다.</div>}<input ref={replaceInput} className="visually-hidden" type="file" accept="image/*" onChange={(event) => void replace(event)} /></div></section>;
}
