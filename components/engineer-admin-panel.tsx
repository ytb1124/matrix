"use client";

/* eslint-disable @next/next/no-img-element, react-hooks/set-state-in-effect */
import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ImagePlus, Plus, Save, Trash2, X } from "lucide-react";
import { draftKey, readDraft, writeDraft } from "@/lib/browser-draft";
import { useDraftOwner, useDraftStorage } from "@/hooks/use-draft-storage";
import { formatKst } from "@/lib/date-format";
import { uploadEngineerProjectImage } from "@/lib/engineer-project-upload";
import { engineerHomepagePath } from "@/lib/engineer-profile";
import { validateEngineerPublication } from "@/lib/engineer-services";
import { EngineerFields, blankEngineerFields, engineerFieldsPayload, normalizeEngineerFields, type EngineerFieldsValue } from "@/components/engineer-fields";

type EngineerRow = Record<string, unknown> & {
  id: string;
  slug: string;
  engineer_homepage_addresses: { slug: string } | null;
  display_name: string;
  updated_at: string | null;
};
type VenueOption = { id: string; name: string; slug: string };
type EngineerForm = EngineerFieldsValue & {
  slug: string;
  profile_image_url: string | null;
  profile_image_storage_path: string | null;
  consent_confirmed: boolean;
  is_public: boolean;
};
const blank: EngineerForm = {
  ...blankEngineerFields,
  slug: "",
  display_name: "",
  profile_image_url: null,
  profile_image_storage_path: null,
  roles: [],
  activity_areas: [],
  specialties: [],
  consent_confirmed: false,
  is_public: false,
};
const fileName = (name: string) =>
  name
    .normalize("NFKD")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "") || "profile";

export function EngineerAdminPanel({
  supabase,
  sidebarTargetId,
}: {
  supabase: SupabaseClient;
  sidebarTargetId: string;
}) {
  const [engineers, setEngineers] = useState<EngineerRow[]>([]);
  const [venues, setVenues] = useState<VenueOption[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [form, setForm] = useState<EngineerForm>(blank);
  const [venueIds, setVenueIds] = useState<string[]>([]);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [imageBusy, setImageBusy] = useState(false);
  const [sidebarTarget, setSidebarTarget] = useState<HTMLElement | null>(null);
  const owner = useDraftOwner(supabase);
  const [readyId, setReadyId] = useState<string | null>(null);
  const homepageSlug = engineers.find((engineer) => engineer.id === selectedId)?.engineer_homepage_addresses?.slug;
  const { restore, backup, clear, notice } = useDraftStorage<{ form: EngineerForm; venueIds: string[] }>(owner ? draftKey("matrix", owner, "admin-engineer", selectedId ?? "new") : null, true);
  useEffect(() => {
    if (!owner) return;
    try { setSelectedId(readDraft(window.localStorage, draftKey("matrix", owner, "admin-engineer-ui", "last"), { id: "" }).value.id || null); } catch { /* Storage failure is reported by the form. */ }
  }, [owner, supabase]);
  const selectEngineer = (id: string | null) => {
    setSelectedId(id);
    if (owner) try { writeDraft(window.localStorage, draftKey("matrix", owner, "admin-engineer-ui", "last"), { id: id ?? "" }); } catch { /* Form reports backup failures. */ }
  };
  const load = useCallback(async () => {
    const [engineerResult, venueResult] = await Promise.all([
      supabase.from("engineers").select("*, engineer_homepage_addresses(slug)").or("user_id.is.null,status.eq.approved").order("display_name"),
      supabase.from("venues").select("id,name,slug").order("name"),
    ]);
    if (engineerResult.error) setMessage(engineerResult.error.message);
    setEngineers((engineerResult.data ?? []) as EngineerRow[]);
    setVenues((venueResult.data ?? []) as VenueOption[]);
  }, [supabase]);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    setSidebarTarget(document.getElementById(sidebarTargetId));
  }, [sidebarTargetId]);
  useEffect(() => {
    if (!owner) return;
    let active = true;
    setReadyId(null);
    if (!selectedId) {
      const restored = restore({ form: blank, venueIds: [] });
      setForm({ ...blank, ...restored.form }); setVenueIds(restored.venueIds); setUpdatedAt(null); setReadyId("new");
      return;
    }
    const engineer = engineers.find((item) => item.id === selectedId);
    if (!engineer) return;
    void (async () => {
      const { data, error } = await supabase.from("engineer_venues").select("venue_id").eq("engineer_id", engineer.id);
      if (!active) return;
      if (error) { setMessage("공연장 연결을 불러오지 못했습니다. 다시 시도해 주세요."); return; }
      const restored = restore({ form: {
        ...normalizeEngineerFields(engineer), slug: engineer.slug,
        profile_image_url: typeof engineer.profile_image_url === "string" ? engineer.profile_image_url : null,
        profile_image_storage_path: typeof engineer.profile_image_storage_path === "string" ? engineer.profile_image_storage_path : null,
        consent_confirmed: engineer.consent_confirmed === true, is_public: engineer.is_public === true,
      }, venueIds: (data ?? []).map((row) => String(row.venue_id)) });
      setForm({ ...restored.form, services: restored.form.services ?? normalizeEngineerFields(engineer).services, career_history: restored.form.career_history ?? normalizeEngineerFields(engineer).career_history, certifications: restored.form.certifications ?? normalizeEngineerFields(engineer).certifications }); setVenueIds(restored.venueIds); setUpdatedAt(engineer.updated_at); setReadyId(selectedId);
    })();
    return () => { active = false; };
  }, [selectedId, engineers, supabase, owner, restore]);
  const changeForm = (next: EngineerForm) => { setForm(next); backup({ form: next, venueIds }); };
  const changeVenues = (next: string[]) => { setVenueIds(next); backup({ form, venueIds: next }); };
  const set = <K extends keyof EngineerForm>(key: K, value: EngineerForm[K]) => changeForm({ ...form, [key]: value });
  const uploadProjectImage = async (file: File) => {
    setImageBusy(true);
    try { return await uploadEngineerProjectImage(supabase, file); }
    finally { setImageBusy(false); }
  };
  const chooseNew = () => { selectEngineer(null); setMessage(""); };
  const save = async () => {
    if (!form.slug?.trim() || !form.display_name?.trim()) {
      setMessage("활동명과 slug를 입력하세요.");
      return;
    }
    const publishing = form.is_public && form.consent_confirmed;
    try {
      const fields = engineerFieldsPayload(form, {requirePrices: publishing});
      if (publishing) validateEngineerPublication({...fields, profile_image_url:form.profile_image_url});
    } catch (error) { setMessage(error instanceof Error ? error.message : "서비스와 경력 입력을 확인해 주세요."); return; }
    setSaving(true);
    setMessage("");
    const storedForm = { ...form };
    delete storedForm.tagInputs;
    const payload = {
      ...storedForm,
      ...engineerFieldsPayload(form, {requirePrices:publishing}),
      status: form.is_public && form.consent_confirmed ? "approved" : "draft",
      slug: form.slug.trim(),
      display_name: form.display_name.trim(),
      profile_image_url: form.profile_image_url || null,
      profile_image_storage_path: form.profile_image_storage_path || null,
      roles: engineerFieldsPayload(form, {requirePrices:publishing}).roles,
      bio: form.bio || null,
    };
    const result = selectedId
      ? await supabase
          .from("engineers")
          .update(payload)
          .eq("id", selectedId)
          .select()
          .single()
      : await supabase.from("engineers").insert(payload).select().single();
    if (result.error || !result.data) {
      setMessage(result.error?.message ?? "엔지니어 저장에 실패했습니다.");
      setSaving(false);
      return;
    }
    const id = String((result.data as { id: string }).id);
    const existingLinks = await supabase.from("engineer_venues").select("venue_id").eq("engineer_id", id);
    if (existingLinks.error) { setMessage("프로필은 저장됐지만 공연장 연결을 확인하지 못했습니다."); setSaving(false); return; }
    const existingIds = (existingLinks.data ?? []).map((row) => String(row.venue_id));
    const removed = existingIds.filter((venueId) => !venueIds.includes(venueId));
    const added = [...new Set(venueIds)].filter((venueId) => !existingIds.includes(venueId));
    if (removed.length) {
      const result = await supabase.from("engineer_venues").delete().eq("engineer_id", id).in("venue_id", removed);
      if (result.error) { setMessage("프로필은 저장됐지만 공연장 연결 해제에 실패했습니다."); setSaving(false); return; }
    }
    if (added.length) {
      const result = await supabase.from("engineer_venues").insert(added.map((venueId) => ({ engineer_id: id, venue_id: venueId })));
      if (result.error) { setMessage("프로필은 저장됐지만 공연장 연결 추가에 실패했습니다."); setSaving(false); return; }
    }
    clear();
    selectEngineer(id);
    setUpdatedAt(String((result.data as EngineerRow).updated_at ?? ""));
    setMessage("엔지니어 정보를 저장했습니다.");
    await load();
    setSaving(false);
  };
  const uploadImage = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !selectedId) return;
    setImageBusy(true);
    try {
      const path = `${selectedId}/${crypto.randomUUID()}-${fileName(file.name)}`;
      const upload = await supabase.storage
        .from("engineer-images")
        .upload(path, file, {
          upsert: false,
          contentType: file.type || undefined,
        });
      if (upload.error) throw upload.error;
      const publicUrl = supabase.storage
        .from("engineer-images")
        .getPublicUrl(path).data.publicUrl;
      const oldPath = form.profile_image_storage_path;
      const result = await supabase
        .from("engineers")
        .update({
          profile_image_url: publicUrl,
          profile_image_storage_path: path,
        })
        .eq("id", selectedId)
        .select()
        .single();
      if (result.error) throw result.error;
      if (oldPath)
        await supabase.storage.from("engineer-images").remove([oldPath]);
      changeForm({ ...form, profile_image_url: publicUrl, profile_image_storage_path: path });
      setUpdatedAt(String((result.data as EngineerRow).updated_at ?? ""));
      setMessage("프로필 사진을 저장했습니다.");
      await load();
    } catch (error) {
      setMessage(
        `프로필 사진 업로드에 실패했습니다: ${error instanceof Error ? error.message : "알 수 없는 오류"}`,
      );
    } finally {
      setImageBusy(false);
    }
  };
  const removeImage = async () => {
    const current = engineers.find((item) => item.id === selectedId);
    if (current?.is_public === true && current?.status === "approved") {
      setMessage("공개 프로필에는 사진이 필수입니다. 사진을 교체하거나 비공개로 저장한 뒤 삭제해 주세요.");
      return;
    }
    if (
      !selectedId ||
      !form.profile_image_url ||
      !window.confirm("프로필 사진을 삭제할까요?")
    )
      return;
    setImageBusy(true);
    const result = await supabase
      .from("engineers")
      .update({ profile_image_url: null, profile_image_storage_path: null })
      .eq("id", selectedId)
      .select()
      .single();
    if (result.error) setMessage(result.error.message);
    else {
      if (form.profile_image_storage_path)
        await supabase.storage
          .from("engineer-images")
          .remove([form.profile_image_storage_path]);
      changeForm({ ...form, profile_image_url: null, profile_image_storage_path: null });
      setUpdatedAt(String((result.data as EngineerRow).updated_at ?? ""));
      setMessage("프로필 사진을 삭제했습니다.");
      await load();
    }
    setImageBusy(false);
  };
  const remove = async () => {
    if (!selectedId || !window.confirm("이 엔지니어를 삭제할까요?")) return;
    const { error } = await supabase
      .from("engineers")
      .delete()
      .eq("id", selectedId);
    if (error) setMessage(error.message);
    else {
      clear();
      selectEngineer(null);
      setForm(blank);
      setVenueIds([]);
      setUpdatedAt(null);
      setMessage("삭제했습니다.");
      await load();
    }
  };
  const engineerList = (
    <div className="engineer-admin-sidebar">
      <div className="engineer-admin-head">
        <h2>엔지니어</h2>
        <button onClick={chooseNew}>
          <Plus />
          추가
        </button>
      </div>
      {engineers.map((engineer) => (
        <button
          key={engineer.id}
          className={selectedId === engineer.id ? "selected" : ""}
          onClick={() => selectEngineer(engineer.id)}
        >
          <strong>{engineer.display_name}</strong>
          <span>{Array.isArray(engineer.roles) ? engineer.roles.join(" · ") : "역할 미입력"}</span>
        </button>
      ))}
      {engineers.length === 0 && (
        <p className="engineer-admin-empty">등록된 엔지니어 없음</p>
      )}
    </div>
  );

  return (
    <>
      {sidebarTarget ? createPortal(engineerList, sidebarTarget) : null}
      <div className="engineer-admin-editor">
        <header>
          <div>
            <p>MATRIX ENGINEER POOL</p>
            <h1>{form.display_name || "새 엔지니어"}</h1>
          </div>
          <div>
            <button
              className="danger"
              onClick={() => void remove()}
              disabled={!selectedId}
            >
              <Trash2 />
              삭제
            </button>
            <button
              className="save"
              onClick={() => void save()}
              disabled={saving || imageBusy || readyId !== (selectedId ?? "new")}
            >
              <Save />
              {saving ? "저장 중" : "저장"}
            </button>
          </div>
        </header>
        {message && <div className="admin-message">{message}</div>}
        {notice && <p className="draft-notice" role="status">{notice}</p>}
        <fieldset className="draft-fields" disabled={saving || imageBusy || readyId !== (selectedId ?? "new")}>
        <div className="admin-section">
          <h2>프로필 주소</h2>
          {homepageSlug && <p><a href={engineerHomepagePath(homepageSlug)} target="_blank" rel="noreferrer">개인 홈페이지 열기 ↗</a></p>}
          <label className="ep-field">프로필 slug
            <input value={form.slug} onChange={(event) => set("slug", event.target.value)} />
          </label>
        </div>
        <EngineerFields
          value={form}
          uploadProjectImage={uploadProjectImage}
          onChange={(fields) => changeForm({ ...form, ...fields })}
          venues={venues}
        />
        <div className="admin-section">
          <h2>Matrix 등록 공연장 경험 여부</h2>
          <div className="admin-venue-checkboxes">
            {venues.map((venue) => (
              <label key={venue.id}>
                <input type="checkbox" checked={venueIds.includes(venue.id)}
                  onChange={(event) => changeVenues(event.target.checked
                    ? [...venueIds, venue.id] : venueIds.filter((id) => id !== venue.id))} />
                <span>{venue.name}</span>
              </label>
            ))}
          </div>
        </div>
        <div className="admin-section">
          <h2>프로필 이미지 *</h2>
          <div className="admin-form-grid">
            <div className="profile-image-manager">
              {form.profile_image_url ? (
                <img src={form.profile_image_url} alt="프로필 미리보기" />
              ) : (
                <div className="admin-no-image">
                  <ImagePlus />
                  등록된 사진이 없습니다.
                </div>
              )}
              <div>
                <label className="image-upload">
                  <ImagePlus />
                  {imageBusy
                    ? "처리 중"
                    : form.profile_image_url
                      ? "사진 교체"
                      : "사진 업로드"}
                  <input
                    type="file"
                    accept="image/*"
                    disabled={!selectedId || imageBusy}
                    onChange={(event) => void uploadImage(event)}
                  />
                </label>
                {form.profile_image_url && (
                  <button
                    type="button"
                    className="image-delete-button"
                    onClick={() => void removeImage()}
                    disabled={imageBusy}
                  >
                    <X />
                    삭제
                  </button>
                )}
                {!selectedId && (
                  <p className="admin-image-help">
                    먼저 엔지니어 정보를 저장하면 사진을 업로드할 수 있습니다.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
        {updatedAt && (
          <p className="admin-updated">
            최근 수정 {formatKst(updatedAt) ?? "확인 필요"}
          </p>
        )}
        <div className="admin-section">
          <h2>공개 설정</h2>
          <div className="admin-form-grid">
            <BoolField
              label="공개 동의 확인"
              value={form.consent_confirmed}
              onChange={(value) => set("consent_confirmed", value)}
            />
            <BoolField
              label="공개 상태"
              value={form.is_public}
              onChange={(value) => set("is_public", value)}
            />
          </div>
        </div>
        </fieldset>
      </div>
    </>
  );
}

function BoolField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="admin-field">
      <span>{label}</span>
      <select
        value={String(value)}
        onChange={(event) => onChange(event.target.value === "true")}
      >
        <option value="false">아니오</option>
        <option value="true">예</option>
      </select>
    </label>
  );
}
