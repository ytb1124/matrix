import type { SupabaseClient } from "@supabase/supabase-js";

export const memberRoles = { engineer: "엔지니어", artist: "아티스트", industry: "공연업계 종사자", audience: "관객 · 공연 애호가", other: "기타" };
export const engineerParts = { foh: "음향 · FOH", monitor: "음향 · 모니터", system: "음향 · 시스템", rf: "음향 · RF", recording: "레코딩 · 믹싱", lighting: "조명", video: "영상", stage: "무대", backline: "백라인 · 악기 테크", other: "기타 파트" };
export const artistTypes = { vocalist: "보컬", instrumentalist: "연주자", rapper: "래퍼", dj: "DJ", producer: "프로듀서", composer: "작곡가", performer: "퍼포머", other: "기타 활동" };
export const instruments = { guitar: "기타", bass: "베이스", drums: "드럼", keyboard: "건반 · 피아노", percussion: "퍼커션", strings: "현악기", brass: "금관악기", woodwind: "목관악기", traditional: "국악기", electronic: "전자악기", other: "그 외 악기" };
export const industryJobs = { venue: "공연장 운영", planning: "공연 기획 · 제작", management: "아티스트 매니지먼트", directing: "연출 · 무대감독", stagecrew: "무대 스태프", rental: "장비 렌탈", education: "교육 · 연구", student: "관련 전공 학생", other: "기타 업무" };
export const memberConsentVersion = "2026-10-23-v1";
export type MemberDraft = { nickname: string; roles: string[]; engineer_parts: string[]; artist_types: string[]; instruments: string[]; industry_jobs: string[]; other_detail: string; privacy_agreed: boolean; service_notice_agreed: boolean; marketing_agreed: boolean };
export type MemberProfile = Omit<MemberDraft, "privacy_agreed" | "service_notice_agreed" | "marketing_agreed"> & { user_id: string; privacy_agreed_at: string; service_notice_agreed_at: string; marketing_agreed_at: string | null; completed_at: string; updated_at: string };
export const emptyMemberDraft = (): MemberDraft => ({ nickname: "", roles: [], engineer_parts: [], artist_types: [], instruments: [], industry_jobs: [], other_detail: "", privacy_agreed: false, service_notice_agreed: false, marketing_agreed: false });
export function normalizeNickname(value: string): string { return value.normalize("NFC").trim().replace(/ +/g, " "); }
export function validateMemberDraft(input: MemberDraft): MemberDraft {
  const nickname = normalizeNickname(input.nickname);
  if (!/^[A-Za-z0-9가-힣ㄱ-ㅎㅏ-ㅣ_ ]{2,20}$/.test(nickname)) throw new Error("닉네임은 한글·영문·숫자·밑줄·공백으로 2~20자 입력해 주세요.");
  if (["matrix", "매트릭스", "관리자", "운영자", "admin", "administrator", "system"].includes(nickname.toLowerCase())) throw new Error("서비스 운영자로 오인할 수 있는 닉네임은 사용할 수 없습니다.");
  const validate = (values: string[], options: Record<string, string>, label: string) => {
    if (!Array.isArray(values) || values.some((value) => !Object.hasOwn(options, value))) throw new Error(`${label} 항목을 다시 선택해 주세요.`);
    return [...new Set(values)];
  };
  const roles = validate(input.roles, memberRoles, "활동 분야");
  if (!roles.length) throw new Error("활동 분야를 하나 이상 선택해 주세요.");
  const parts = roles.includes("engineer") ? validate(input.engineer_parts, engineerParts, "엔지니어 파트") : [];
  const types = roles.includes("artist") ? validate(input.artist_types, artistTypes, "아티스트 활동") : [];
  const gear = types.includes("instrumentalist") ? validate(input.instruments, instruments, "악기") : [];
  const jobs = roles.includes("industry") ? validate(input.industry_jobs, industryJobs, "담당 업무") : [];
  if (roles.includes("engineer") && !parts.length) throw new Error("담당하는 엔지니어 파트를 선택해 주세요.");
  if (roles.includes("artist") && !types.length) throw new Error("아티스트 활동 형태를 선택해 주세요.");
  if (types.includes("instrumentalist") && !gear.length) throw new Error("연주하는 악기를 선택해 주세요.");
  if (roles.includes("industry") && !jobs.length) throw new Error("공연업계 담당 업무를 선택해 주세요.");
  if (input.other_detail.trim().length > 100) throw new Error("추가 소개는 100자 이내로 입력해 주세요.");
  if (!input.privacy_agreed || !input.service_notice_agreed) throw new Error("필수 동의 항목을 확인해 주세요.");
  return { ...input, nickname, roles, engineer_parts: parts, artist_types: types, instruments: gear, industry_jobs: jobs, other_detail: input.other_detail.trim(), marketing_agreed: Boolean(input.marketing_agreed) };
}
export function memberDraft(profile: MemberProfile): MemberDraft { return { ...profile, privacy_agreed: Boolean(profile.privacy_agreed_at), service_notice_agreed: Boolean(profile.service_notice_agreed_at), marketing_agreed: Boolean(profile.marketing_agreed_at) }; }
export async function loadMemberProfile(supabase: Pick<SupabaseClient, "from">, userId: string): Promise<MemberProfile | null> {
  const { data, error } = await supabase.from("member_profiles").select("*").eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return data as MemberProfile | null;
}
export function memberProfileError(error: unknown): string {
  const detail = error && typeof error === "object" ? error as { code?: string; message?: string } : {};
  if (detail.code === "23505") return "이미 사용 중인 닉네임입니다. 다른 닉네임을 입력해 주세요.";
  if (["42P01", "PGRST202", "PGRST205"].includes(detail.code || "")) return "회원 정보 설정을 준비 중입니다. 잠시 후 다시 시도해 주세요.";
  if (detail.code === "42501") return "다시 로그인한 뒤 회원 정보를 저장해 주세요.";
  return detail.message || "회원 정보를 저장하지 못했습니다. 다시 시도해 주세요.";
}
export function memberLabels(values: string[] | undefined, labels: Record<string, string>): string { return (values ?? []).map((value) => labels[value] || value).join(" · "); }
