"use client";

import { useLanguage } from "@/components/language-provider";
import { useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useSiteAuth } from "@/components/site-auth-provider";
import { artistTypes, emptyMemberDraft, engineerParts, industryJobs, instruments, memberConsentVersion, memberDraft, memberProfileError, memberRoles, validateMemberDraft, type MemberDraft } from "@/lib/member-profile";
import { safeAuthNext } from "@/lib/account-auth";

function Choices({ legend, options, value, onChange, disabled }: { legend: string; options: Record<string, string>; value: string[]; onChange: (next: string[]) => void; disabled: boolean }) {
  return <fieldset className="mp-choices" disabled={disabled}><legend>{legend}<small>복수 선택 가능</small></legend><div>{Object.entries(options).map(([key, label]) => <label key={key} className={value.includes(key) ? "selected" : ""}><input type="checkbox" checked={value.includes(key)} onChange={(event) => onChange(event.target.checked ? [...value, key] : value.filter((item) => item !== key))} /><span>{label}</span></label>)}</div></fieldset>;
}

export function MemberProfileForm({ next = "/", setup = false }: { next?: string; setup?: boolean }) {
  const { supabase, user, loading, memberLoading, memberError, memberProfile, refreshMemberProfile } = useSiteAuth();
  if (loading || memberLoading) return <p role="status">회원 정보를 확인하고 있습니다.</p>;
  if (!user) return <div className="mp-login"><p>로그인한 뒤 닉네임과 활동 분야를 설정할 수 있습니다.</p><a href={`/login?${new URLSearchParams({ next: `/account?${new URLSearchParams({ next: safeAuthNext(next), ...(setup ? { setup: "1" } : {}) })}` })}`}>로그인하기 →</a></div>;
  if (!supabase || memberError) return <div role="alert"><p>{memberError || "회원 정보 연결 설정이 필요합니다."}</p><button type="button" onClick={() => window.location.reload()}>다시 불러오기</button></div>;
  return <MemberProfileFields key={user.id} supabase={supabase} initial={memberProfile ? memberDraft(memberProfile) : emptyMemberDraft()} initialRevision={memberProfile?.updated_at ?? null} existing={Boolean(memberProfile)} setup={setup} next={next} onSaved={refreshMemberProfile} />;
}

export function MemberProfileFields({ supabase, initial, initialRevision = null, existing, setup, next, onSaved }: { supabase: SupabaseClient; initial: MemberDraft; initialRevision?: string | null; existing: boolean; setup: boolean; next: string; onSaved: () => Promise<void> }) {
  const { href } = useLanguage();
  const [draft, setDraft] = useState(initial);
  const [revision, setRevision] = useState(initialRevision);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const inFlight = useRef(false);
  const patch = <K extends keyof MemberDraft>(key: K, value: MemberDraft[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const toggleRoles = (roles: string[]) => setDraft((current) => ({ ...current, roles, engineer_parts: roles.includes("engineer") ? current.engineer_parts : [], artist_types: roles.includes("artist") ? current.artist_types : [], instruments: roles.includes("artist") ? current.instruments : [], industry_jobs: roles.includes("industry") ? current.industry_jobs : [] }));
  return <form className="mp-form" onSubmit={async (event) => {
    event.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true; setPending(true); setError(""); setMessage("");
    try {
      const value = validateMemberDraft(draft);
      const result = await supabase.rpc("save_member_profile", { p_nickname: value.nickname, p_roles: value.roles, p_engineer_parts: value.engineer_parts, p_artist_types: value.artist_types, p_instruments: value.instruments, p_industry_jobs: value.industry_jobs, p_other_detail: value.other_detail, p_privacy_agreed: value.privacy_agreed, p_service_notice_agreed: value.service_notice_agreed, p_marketing_agreed: value.marketing_agreed, p_consent_version: memberConsentVersion, p_expected_updated_at: revision });
      if (result.error) throw result.error;
      setDraft(value);
      setRevision(result.data.updated_at ?? revision);
      await onSaved();
      if (setup) window.location.replace(href(safeAuthNext(next) === "/account" ? "/" : safeAuthNext(next)));
      else setMessage("닉네임, 활동 분야와 수신동의 설정을 저장했습니다.");
    } catch (reason) { setError(memberProfileError(reason)); }
    finally { inFlight.current = false; setPending(false); }
  }}>
    <section className="mp-section"><span className="mp-step">01 / 나를 부르는 이름</span><label className="mp-nickname">MATRIX 닉네임<input required minLength={2} maxLength={20} autoComplete="nickname" placeholder="매트릭스에서 사용할 닉네임" value={draft.nickname} onChange={(event) => patch("nickname", event.target.value)} disabled={pending} /><small>한글·영문·숫자·밑줄·공백 2~20자. 다른 회원과 중복되지 않는 이름을 사용해 주세요.</small></label></section>
    <section className="mp-section"><span className="mp-step">02 / 공연과 만나는 방법</span><Choices legend="어떤 분야에서 활동하시나요?" options={memberRoles} value={draft.roles} onChange={toggleRoles} disabled={pending} />
      {draft.roles.includes("engineer") && <Choices legend="담당하는 엔지니어 파트" options={engineerParts} value={draft.engineer_parts} onChange={(value) => patch("engineer_parts", value)} disabled={pending} />}
      {draft.roles.includes("artist") && <Choices legend="아티스트 활동 형태" options={artistTypes} value={draft.artist_types} onChange={(artist_types) => setDraft((current) => ({ ...current, artist_types, instruments: artist_types.includes("instrumentalist") ? current.instruments : [] }))} disabled={pending} />}
      {draft.roles.includes("artist") && draft.artist_types.includes("instrumentalist") && <Choices legend="연주하는 악기" options={instruments} value={draft.instruments} onChange={(value) => patch("instruments", value)} disabled={pending} />}
      {draft.roles.includes("industry") && <Choices legend="공연업계 담당 업무" options={industryJobs} value={draft.industry_jobs} onChange={(value) => patch("industry_jobs", value)} disabled={pending} />}
      <label className="mp-nickname">추가 소개 <small>선택</small><input maxLength={100} placeholder="목록에 없는 파트나 악기, 활동을 알려주세요." value={draft.other_detail} onChange={(event) => patch("other_detail", event.target.value)} disabled={pending} /></label>
    </section>
    <section className="mp-section mp-consents"><span className="mp-step">03 / 정보와 알림 설정</span>
      <label><input type="checkbox" required checked={draft.privacy_agreed} onChange={(event) => patch("privacy_agreed", event.target.checked)} disabled={pending} /><span><strong>[필수] 회원 정보 수집·이용 동의</strong><small>닉네임, 활동 분야와 세부 활동을 계정 관리·서비스 이용 안내에 사용합니다. 본인과 관리자만 조회하며, 공개 엔지니어 프로필은 별도로 등록합니다. 회원 탈퇴 시 삭제합니다.</small></span></label>
      <label><input type="checkbox" required checked={draft.service_notice_agreed} onChange={(event) => patch("service_notice_agreed", event.target.checked)} disabled={pending} /><span><strong>[필수] 카카오톡 서비스 알림 수신 동의</strong><small>예약·프로필 등록·승인 결과·계정 연결 등 서비스 이용에 필요한 안내에 동의합니다. 카카오톡 알림은 알림 서비스 준비 후 발송됩니다.</small></span></label>
      <label><input type="checkbox" checked={draft.marketing_agreed} onChange={(event) => patch("marketing_agreed", event.target.checked)} disabled={pending} /><span><strong>[선택] 카카오톡 광고·홍보 수신 동의</strong><small>공연 소식, 이벤트와 혜택 안내 수신에 동의합니다. 동의하지 않아도 가입·이용할 수 있으며, 이 화면에서 언제든 철회할 수 있습니다.</small></span></label>
      <p>성별·나이·실명은 수집하지 않습니다. 카카오 닉네임과 MATRIX 닉네임은 서로 다를 수 있습니다.</p>
    </section>
    {error && <div className="mp-error" role="alert">{error}<button type="button" onClick={() => window.location.reload()}>최신 정보 다시 불러오기</button></div>}{message && <p className="mp-success" role="status">{message}</p>}
    <footer><button type="submit" disabled={pending}>{pending ? "저장 중…" : setup || !existing ? "설정 완료하고 시작하기" : "변경 사항 저장"}</button><small>활동 분야는 가입 후에도 변경할 수 있습니다.</small></footer>
  </form>;
}
