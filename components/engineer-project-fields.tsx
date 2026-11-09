"use client";

/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { projectCategories, type EngineerCredit } from "@/lib/engineer-profile";
import { safeProfileLink } from "@/lib/engineer-services";

type Props = { value: EngineerCredit[]; onChange: (value: EngineerCredit[]) => void; uploadImage?: (file: File) => Promise<string> };
export function EngineerProjectFields({ value, onChange, uploadImage }: Props) {
  const [uploading, setUploading] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const update = (index: number, item: EngineerCredit) => onChange(value.map((current, position) => position === index ? item : current));
  const move = (index: number, direction: number) => {
    const next = [...value];
    [next[index], next[index + direction]] = [next[index + direction], next[index]];
    onChange(next);
  };
  const upload = async (index: number, file?: File) => {
    if (!file || !uploadImage) return;
    setUploading(index); setMessage("");
    try { update(index, { ...value[index], imageUrl: await uploadImage(file) }); setMessage("사진을 추가했습니다. 프로필 저장 또는 수정 요청을 제출해 주세요."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "사진을 업로드하지 못했습니다. 다시 시도해 주세요."); }
    finally { setUploading(null); }
  };
  return <section><h2>프로젝트 · 참여 이력</h2><p className="ef-help">개인 홈페이지에 사진, 작업 설명과 담당 역할이 함께 표시됩니다. 대표 작업을 선택하고 표시 순서를 정해 주세요.</p>
    {message && <p className="ep-message" role="status">{message}</p>}
    <fieldset className="ep-project-fields" disabled={uploading !== null}>
      <div className="ep-rows">{value.map((item, index) => <div className="ep-row" key={index}>
        <div className="ep-wide ep-project-actions"><strong>프로젝트 {index + 1}</strong><button type="button" disabled={index === 0} onClick={() => move(index, -1)} aria-label={`프로젝트 ${index + 1} 위로 이동`}>↑ 위로</button><button type="button" disabled={index === value.length - 1} onClick={() => move(index, 1)} aria-label={`프로젝트 ${index + 1} 아래로 이동`}>↓ 아래로</button><button type="button" onClick={() => onChange(value.filter((_, position) => position !== index))} aria-label={`프로젝트 ${index + 1} 삭제`}>삭제</button></div>
        <label className="ep-field">분류<select value={item.category ?? "live"} onChange={(event) => update(index, { ...item, category: event.target.value as EngineerCredit["category"] })}>{Object.entries(projectCategories).map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select></label>
        {(["project", "artist", "role", "venue", "date"] as const).map((key) => <label className="ep-field" key={key}>{{ project: "공연 / 프로젝트명", artist: "아티스트 / 협업자", role: "담당 역할", venue: "장소 / 스튜디오", date: "날짜 / 기간" }[key]}<input value={item[key]} onChange={(event) => update(index, { ...item, [key]: event.target.value })} /></label>)}
        <label className="ep-field ep-wide">작업 설명<textarea rows={3} value={item.description} placeholder="어떤 공연이나 프로젝트였나요?" onChange={(event) => update(index, { ...item, description: event.target.value })} /></label>
        <label className="ep-field ep-wide">내가 한 일<textarea rows={3} value={item.roleDescription ?? ""} placeholder="본인이 담당한 업무, 사용한 기술, 작업 결과를 소개해 주세요." onChange={(event) => update(index, { ...item, roleDescription: event.target.value })} /></label>
        <div className="ep-wide ep-project-image">{item.imageUrl && safeProfileLink(item.imageUrl) && <img src={safeProfileLink(item.imageUrl)!} alt={`${item.project || "프로젝트"} 이미지 미리보기`} />}{uploadImage && <label className="ep-field">{uploading === index ? "사진 업로드 중…" : "대표 사진 / 포스터 업로드"}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={(event) => { void upload(index, event.target.files?.[0]); event.target.value = ""; }} /></label>}<label className="ep-field">또는 이미지 주소<input type="url" placeholder="https://…" value={item.imageUrl ?? ""} onChange={(event) => update(index, { ...item, imageUrl: event.target.value })} /></label>{item.imageUrl && <button type="button" onClick={() => update(index, { ...item, imageUrl: "" })}>사진 연결 해제</button>}</div>
        <label className="ep-field ep-wide">대표 링크 (영상 · 음원 · 프로젝트 페이지)<input type="url" placeholder="https://…" value={item.url} onChange={(event) => update(index, { ...item, url: event.target.value })} /></label>
        <div className="ep-wide ep-project-resources"><p>관련 자료</p>{(item.resources ?? []).map((resource, position) => <div className="ep-project-resource" key={position}><label className="ep-field">표시 이름<input value={resource.label} placeholder="영상, 논문, 음원, GitHub 등" onChange={(event) => update(index, { ...item, resources: item.resources!.map((link, i) => i === position ? { ...link, label: event.target.value } : link) })} /></label><label className="ep-field">자료 주소<input type="url" value={resource.url} placeholder="https://…" onChange={(event) => update(index, { ...item, resources: item.resources!.map((link, i) => i === position ? { ...link, url: event.target.value } : link) })} /></label><button type="button" aria-label={`${resource.label || "자료"} 링크 삭제`} onClick={() => update(index, { ...item, resources: item.resources!.filter((_, i) => i !== position) })}>삭제</button></div>)}<button type="button" className="ep-add" onClick={() => update(index, { ...item, resources: [...(item.resources ?? []), { label: "", url: "" }] })}>+ 자료 링크 추가</button></div>
        <label className="ef-current ep-wide"><input type="checkbox" checked={item.featured === true} onChange={(event) => update(index, { ...item, featured: event.target.checked })} />대표 작업으로 표시</label>
      </div>)}</div>
      <button type="button" className="ep-add" onClick={() => onChange([...value, { artist: "", project: "", role: "", venue: "", date: "", description: "", url: "", category: "live", resources: [] }])}>+ 프로젝트 / 참여 이력 추가</button>
    </fieldset>
  </section>;
}
