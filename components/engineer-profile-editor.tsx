"use client";

/* eslint-disable @next/next/no-img-element, @next/next/no-html-link-for-pages, react-hooks/set-state-in-effect */
import { useCallback, useEffect, useState } from "react";
import { draftKey } from "@/lib/browser-draft";
import { useDraftStorage } from "@/hooks/use-draft-storage";
import { useSiteAuth } from "@/components/site-auth-provider";
import { validateEngineerPublication } from "@/lib/engineer-services";
import { EngineerHomepage } from "@/components/engineer-homepage";
import { EngineerHomepageShare } from "@/components/engineer-homepage-actions";
import { engineerHomepagePath } from "@/lib/engineer-profile";
import { uploadEngineerProjectImage } from "@/lib/engineer-project-upload";
import { AccountLogin } from "@/components/account-login";
import { EngineerAccountClaim } from "@/components/engineer-account-claim";
import { EngineerFields, engineerFieldsPayload, normalizeEngineerFields, type EngineerFieldsValue } from "@/components/engineer-fields";

type Profile = { id: string; user_id: string; slug: string; homepageSlug?: string; updatedAt: string; status: "draft" | "pending" | "approved" | "rejected"; rejection_reason: string | null; profile_image_url: string | null; profile_image_storage_path: string | null; consent_confirmed: boolean; is_public: boolean } & EngineerFieldsValue;
type UpdateRequest = { status: "draft" | "pending" | "approved" | "rejected"; proposed: Record<string, unknown>; rejection_reason: string | null };
const statusLabels = { draft: "작성 중", pending: "검토 대기", approved: "공개 중", rejected: "반려됨" };
function normalize(row: Record<string, unknown>): Profile {
  return { ...normalizeEngineerFields(row), id: String(row.id), user_id: String(row.user_id), slug: String(row.slug), homepageSlug: (row.engineer_homepage_addresses as { slug?: string } | null)?.slug, updatedAt: String(row.updated_at), status: (row.status ?? "draft") as Profile["status"], rejection_reason: typeof row.rejection_reason === "string" ? row.rejection_reason : null, profile_image_url: typeof row.profile_image_url === "string" ? row.profile_image_url : null, profile_image_storage_path: typeof row.profile_image_storage_path === "string" ? row.profile_image_storage_path : null, consent_confirmed: row.consent_confirmed === true, is_public: row.is_public === true };
}
function proposedValue(fields: EngineerFieldsValue, imageUrl: string | null, imagePath: string | null, requirePrices: boolean) {
  return { ...engineerFieldsPayload(fields, {requirePrices}), display_name: fields.display_name.trim(), headline: fields.headline.trim(), profile_image_url: imageUrl, profile_image_storage_path: imagePath };
}

export function EngineerProfileEditor({ config }: { config: { url: string; publishableKey: string } }) {
  const { supabase, user, loading, authError } = useSiteAuth();
  const [targetSlug, setTargetSlug] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [draft, setDraft] = useState<EngineerFieldsValue | null>(null);
  const [draftImage, setDraftImage] = useState<{ url: string | null; path: string | null }>({ url: null, path: null });
  const [canPublish, setCanPublish] = useState(false);
  const [request, setRequest] = useState<UpdateRequest | null>(null);
  const [venues, setVenues] = useState<{ id: string; name: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [preview, setPreview] = useState(false);

  useEffect(() => { setTargetSlug(new URLSearchParams(window.location.search).get("profile")); }, []);
  const { restore, backup, clear, notice } = useDraftStorage<{ fields: EngineerFieldsValue; image: typeof draftImage }>(
    user ? draftKey(config.url, user.id, "engineer-profile", "mine") : null,
  );
  const changeDraft = (fields: EngineerFieldsValue) => { setDraft(fields); backup({ fields, image: draftImage }); };
  const changeImage = (image: typeof draftImage) => { setDraftImage(image); if (draft) backup({ fields: draft, image }); };
  const load = useCallback(async (ownerId: string) => {
    if (!supabase) return;
    const [mine, venueResult] = await Promise.all([
      supabase.from("engineers").select("*, engineer_homepage_addresses(slug)").eq("user_id", ownerId).maybeSingle(),
      supabase.from("venues").select("id,name").order("name"),
    ]);
    if (mine.error) setMessage(mine.error.message);
    setVenues(venueResult.data ?? []);
    if (!mine.data) { setProfile(null); setDraft(null); setRequest(null); setCanPublish(false); return; }
    const current = normalize(mine.data);
    setProfile(current);
    let fields = normalizeEngineerFields(mine.data);
    let image = { url: current.profile_image_url, path: current.profile_image_storage_path };
    let editable = current.status !== "pending";
    if (current.status === "approved") {
      const [revisionResult, permission] = await Promise.all([
        supabase.from("engineer_profile_updates").select("status,proposed,rejection_reason").eq("engineer_id", current.id).maybeSingle(),
        supabase.rpc("can_publish_own_engineer_profile"),
      ]);
      const error = revisionResult.error ?? permission.error;
      if (error) { setCanPublish(false); setDraft(null); setMessage(error.message); return; }
      const direct = permission.data === true && current.is_public && current.consent_confirmed;
      setCanPublish(direct);
      const revision = revisionResult.data as UpdateRequest | null;
      setRequest(revision);
      const proposed = revision && revision.status !== "approved" ? revision.proposed : null;
      fields = proposed ? normalizeEngineerFields({ ...mine.data, ...proposed }) : normalizeEngineerFields(mine.data);
      editable = direct || revision?.status !== "pending";
      image = { url: proposed && "profile_image_url" in proposed ? proposed.profile_image_url as string | null : current.profile_image_url, path: proposed && "profile_image_storage_path" in proposed ? proposed.profile_image_storage_path as string | null : current.profile_image_storage_path };
    } else {
      setRequest(null);
      setCanPublish(false);
    }
    const restored = editable ? restore({ fields, image }) : { fields, image };
    setDraft({ ...restored.fields, services: restored.fields.services ?? fields.services, career_history: restored.fields.career_history ?? fields.career_history, certifications: restored.fields.certifications ?? fields.certifications }); setDraftImage(restored.image);
  }, [supabase, restore]);
  useEffect(() => { if (user) void load(user.id); else { setProfile(null); setDraft(null); setRequest(null); setCanPublish(false); } }, [user, load]);

  const begin = async () => {
    if (!supabase || !user) return;
    setBusy(true); setMessage("");
    const { error } = await supabase.from("engineers").insert({ user_id: user.id, slug: `engineer-${crypto.randomUUID()}`, display_name: user.name, consent_confirmed: true });
    if (error) setMessage(error.message); else await load(user.id);
    setBusy(false);
  };
  const save = async (submit: boolean) => {
    if (!supabase || !profile || !draft || !user || profile.user_id !== user.id || (canPublish && !submit)) return;
    if (submit && (!draft.display_name.trim() || !draft.headline.trim() || !draft.roles.length)) { setMessage("이름, 한 줄 소개, 가능한 역할을 입력하세요."); return; }
    let fields: ReturnType<typeof proposedValue>;
    try {
      fields = proposedValue(draft, draftImage.url, draftImage.path, submit);
      if (submit) validateEngineerPublication(fields);
    } catch (error) { setMessage(error instanceof Error ? error.message : "서비스와 경력 입력을 확인해 주세요."); return; }
    setBusy(true); setMessage("");
    if (profile.status === "approved" && canPublish) {
      const result = await supabase.rpc("publish_own_engineer_profile", {
        p_engineer_id: profile.id,
        p_profile: fields,
        p_expected_updated_at: profile.updatedAt,
      });
      if (result.error) setMessage(result.error.message);
      else { clear(); await load(user.id); setMessage("수정한 내용이 공개 프로필에 반영되었습니다."); }
    } else if (profile.status === "approved") {
      const payload = { engineer_id: profile.id, user_id: user.id, proposed: fields, status: submit ? "pending" : "draft" };
      const result = await supabase.from("engineer_profile_updates").upsert(payload, { onConflict: "engineer_id" });
      if (result.error) setMessage(result.error.message);
      else { clear(); await load(user.id); setMessage(submit ? "수정 요청을 제출했습니다. 승인 전까지 공개 프로필은 그대로 유지됩니다." : "수정 초안을 저장했습니다."); }
    } else {
      const payload = { ...fields, consent_confirmed: true, ...(submit ? { status: "pending" } : {}) };
      const result = await supabase.from("engineers").update(payload).eq("id", profile.id).eq("user_id", user.id);
      if (result.error) setMessage(result.error.message);
      else { clear(); await load(user.id); setMessage(submit ? "등록 요청을 제출했습니다. 관리자 검토를 기다려주세요." : "프로필을 저장했습니다."); }
    }
    setBusy(false);
  };
  const upload = async (file: File | undefined) => {
    if (!file || !supabase || !profile || !user) return;
    if (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) { setMessage("5MB 이하 이미지 파일을 선택하세요."); return; }
    setBusy(true);
    const path = `${user.id}/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "-")}`;
    const result = await supabase.storage.from("engineer-images").upload(path, file, { upsert: false, contentType: file.type });
    if (result.error) setMessage(result.error.message);
    else { changeImage({ url: supabase.storage.from("engineer-images").getPublicUrl(path).data.publicUrl, path }); setMessage(canPublish ? "사진을 선택했습니다. 변경사항 저장을 눌러 반영하세요." : "사진을 선택했습니다. 저장 또는 요청 제출을 눌러 반영하세요."); }
    setBusy(false);
  };
  const uploadProjectImage = async (file: File) => {
    if (!supabase) throw new Error("로그인이 필요합니다.");
    setBusy(true);
    try { return await uploadEngineerProjectImage(supabase, file); }
    finally { setBusy(false); }
  };
  const targetMatches = !targetSlug || (profile?.slug.toLowerCase() === targetSlug.toLowerCase());
  if (!supabase) return <main className="ep-shell"><h1>엔지니어 프로필</h1><p>Supabase 연결 설정이 필요합니다.</p></main>;
  if (loading) return <main className="ep-shell"><p>프로필을 불러오는 중입니다.</p></main>;
  if (!user) return <main className="ep-shell ep-auth-shell">
    <header className="ep-auth-header">
      <p className="workspace-eyebrow">엔지니어 프로필</p>
      <h1>{targetSlug ? "내 프로필 수정" : "엔지니어 등록 요청"}</h1>
      <p>{targetSlug ? "프로필을 등록한 계정으로 로그인해 주세요." : "공연 이력과 기술을 담은 프로필을 만들어 보세요."}</p>
    </header>
    <ol className="ep-auth-steps" aria-label="프로필 등록 과정"><li aria-current="step"><span>01</span> 로그인</li><li><span>02</span> 프로필 작성</li><li><span>03</span> 검토 · 공개</li></ol>
    <AccountLogin next={`/engineers/me${targetSlug ? `?profile=${encodeURIComponent(targetSlug)}` : ""}`} />
    <p className="ep-auth-help">{targetSlug ? "카카오로 로그인하면 본인의 승인된 프로필을 바로 수정할 수 있습니다." : "처음 등록하는 프로필은 관리자 검토 후 공개됩니다."}</p>
    {message && <p className="ep-message" role="alert">{message}</p>}
  </main>;
  if (preview && profile && draft && targetMatches) return <div className="ep-homepage-preview">
    <div className="ep-preview-toolbar"><button type="button" onClick={() => setPreview(false)}>← 편집으로 돌아가기</button><span>내 홈페이지 미리보기 · 저장되지 않은 내용 포함</span></div>
    <EngineerHomepage preview engineer={{
      id: profile.id, slug: profile.slug, displayName: draft.display_name || "이름", profileImageUrl: draftImage.url,
      roles: draft.roles, activityAreas: draft.activity_areas, specialties: draft.specialties,
      bio: draft.bio, headline: draft.headline, region: draft.region, careerStartYear: draft.career_start_year,
      contactUrl: draft.contact_url, snsUrl: null, portfolioUrl: null, links: draft.links,
      credits: draft.credits, careerHistory: draft.career_history, certifications: draft.certifications,
      skills: draft.skills, genres: draft.genres, equipment: draft.equipment, venueExperiences: draft.venue_experiences,
      isPublic: false, venues: [],
    }} />
  </div>;
  const waitingForReview = !canPublish && request?.status === "pending";
  const editingDisabled = busy || profile?.status === "pending" || waitingForReview;
  const homepagePath = profile?.homepageSlug ? engineerHomepagePath(profile.homepageSlug) : null;
  return <main className="ep-shell">
    <div className="ep-top">
      <a href="/engineers">← 엔지니어 목록</a>
      <button type="button" onClick={() => void supabase.auth.signOut()}>로그아웃</button>
    </div>
    <header className="ep-header">
      <p>MATRIX ENGINEER PROFILE</p>
      <h1>{targetSlug ? "내 프로필 수정" : "내 엔지니어 프로필"}</h1>
      <span>{user.name}님 · {user.kakaoLinked ? "카카오 연결 계정" : "이메일 계정"}</span>
    </header>
    {!targetMatches ? <div className="ep-start">
      <h2>등록한 계정으로 다시 로그인해 주세요.</h2>
      <p>현재 로그인한 계정은 이 프로필의 등록 계정과 다릅니다. 로그아웃 후 프로필을 등록한 계정으로 로그인해 주세요. 이메일로 등록했다면 기존 회원 로그인을 이용해 주세요.</p>
    </div> : !profile ? <div className="ep-start">
      <h2>프로필을 시작해볼까요?</h2>
      <p>작성 중에는 나만 볼 수 있습니다. 제출 후 관리자 승인을 받으면 엔지니어 풀에 공개됩니다.</p>
      <button type="button" disabled={busy || Boolean(targetSlug)} onClick={() => void begin()}>{targetSlug ? "등록 계정을 확인해 주세요" : "프로필 만들기"}</button>
    </div> : !draft ? <p role="status">편집 정보를 불러오는 중입니다.</p> : <>
      <div className={`ep-status ${waitingForReview ? "pending" : profile.status}`}>
        <strong>{waitingForReview ? "수정 요청 검토 대기" : statusLabels[profile.status]}</strong>
        {!canPublish && request?.status === "rejected" && request.rejection_reason && <span>수정 요청 반려 사유: {request.rejection_reason}</span>}
        {profile.status === "rejected" && profile.rejection_reason && <span>등록 반려 사유: {profile.rejection_reason}</span>}
        {profile.status === "approved" && <a href={`/engineers/${encodeURIComponent(profile.slug)}`}>공개 프로필 보기 →</a>}
      </div>
      {profile.status === "approved" && <p className="ep-edit-help">
        {canPublish ? "변경사항을 저장하면 공개 프로필과 개인 홈페이지에 바로 반영됩니다." : "카카오로 로그인하면 수정 내용을 바로 공개할 수 있습니다. 이메일 로그인에서 제출한 변경은 관리자 승인 후 공개됩니다."}
      </p>}
      {canPublish && request?.status === "pending" && <p className="ep-edit-help">이전에 제출한 수정 내용을 불러왔습니다. 저장하면 검토 대기 중인 요청을 대신해 공개됩니다.</p>}
      <section className="ep-homepage-panel">
        <div><h2>내 개인 홈페이지</h2><p>프로젝트와 경력을 담은 나만의 주소입니다. 공개 프로필과 같은 정보로 만들어집니다.</p></div>
        {homepagePath && <code>stagematrix.site{decodeURI(homepagePath)}</code>}
        <div className="ep-homepage-buttons">
          <button type="button" onClick={() => setPreview(true)}>홈페이지 미리보기</button>
          {homepagePath && <>
            <a href={homepagePath} target="_blank" rel="noreferrer">공개 홈페이지 열기 ↗</a>
            <EngineerHomepageShare path={homepagePath} />
          </>}
        </div>
        {!homepagePath && <p className="ef-help">공개 승인이 완료되면 활동명으로 홈페이지 주소가 배정됩니다.</p>}
      </section>
      <div className="ep-unified-photo">
        <h2>프로필 사진 *</h2>
        {draftImage.url && <img src={draftImage.url} alt="프로필 사진 미리보기" />}
        <label>사진 선택<input type="file" aria-required="true" accept="image/*" disabled={editingDisabled} onChange={(event) => void upload(event.target.files?.[0])} /></label>
        {draftImage.url && <button type="button" disabled={editingDisabled} onClick={() => changeImage({ url: null, path: null })}>사진 제거</button>}
      </div>
      <fieldset disabled={editingDisabled} className="ep-fields-frame">
        <EngineerFields value={draft} onChange={changeDraft} venues={venues} uploadProjectImage={uploadProjectImage} />
      </fieldset>
      <div className="ep-submit">
        {notice && <p className="draft-notice" role="status">{notice}</p>}
        <p>사진·이름·연락처·업무별 가격은 필수입니다. 한 줄 소개와 역할도 확인해 주세요.</p>
        <div>
          {!canPublish && <button type="button" className="ep-secondary" disabled={editingDisabled} onClick={() => void save(false)}>초안 저장</button>}
          <button type="button" disabled={editingDisabled} onClick={() => void save(true)}>
            {canPublish ? "변경사항 저장" : profile.status === "approved" ? "관리자에게 수정 요청" : "등록 요청 제출"}
          </button>
        </div>
      </div>
    </>}
    {!profile && !targetSlug && <EngineerAccountClaim key={user.id} supabase={supabase} userId={user.id} kakaoLinked={user.kakaoLinked} onLinked={() => void load(user.id)} />}
    {(message || authError) && <p className="ep-message" role="status">{message || authError}</p>}
  </main>;
}
