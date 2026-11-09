import type { SupabaseClient } from "@supabase/supabase-js";

export type AccountView = "engineers" | "members" | "requests" | "history";
export type VerificationMethod = "verified_email" | "existing_contact";
export type ManagedEngineer = { id: string; display_name: string; slug: string; status: string; owner_id: string | null; owner_name: string | null; owner_email: string | null; providers: string[]; link_email: string | null; applicant_email: string | null; pending_requests: number };
export type ManagedMember = { id: string; display_name: string; email: string | null; email_verified: boolean; providers: string[]; is_admin: boolean; engineer_id: string | null; engineer_name: string | null; created_at: string; last_sign_in_at: string | null; nickname?: string | null; roles?: string[]; engineer_parts?: string[]; artist_types?: string[]; instruments?: string[]; industry_jobs?: string[]; other_detail?: string; completed_at?: string | null; service_notice_agreed_at?: string | null; marketing_agreed_at?: string | null };
export type LinkRequest = { id: string; engineer_id: string; user_id: string; engineer_name: string; display_name: string; email: string | null; providers: string[]; link_email: string | null; applicant_email: string | null; message: string; status: "pending" | "approved" | "rejected" | "cancelled"; created_at: string; review_note: string | null; reviewed_at: string | null };
export type LinkEvent = { id: number; engineer_id: string; engineer_name: string; actor_name: string; action: "contact_updated" | "owner_linked" | "request_rejected"; user_id: string | null; method: string | null; note: string; details: Record<string, unknown>; created_at: string };
export type AccountRow = ManagedEngineer | ManagedMember | LinkRequest | LinkEvent;
export type AccountPage<T = AccountRow> = { items: T[]; total: number };
export const accountPageSize = 20;
export const linkStatusLabels = { pending: "검토 대기", approved: "연결 완료", rejected: "반려", cancelled: "취소" };
export const verificationLabels = { verified_email: "인증된 이메일 일치", existing_contact: "기존 연락처로 본인 확인" };

export async function loadAccountPage<T = AccountRow>(supabase: Pick<SupabaseClient, "rpc">, view: AccountView, search = "", filter = "all", page = 0): Promise<AccountPage<T>> {
  if (view === "members" && (filter === "today" || filter === "recent")) {
    const overview = await loadMemberOverview(supabase, search);
    const items = filter === "today" ? overview.todayMembers : overview.recentMembers;
    return { items: items.slice(page * accountPageSize, (page + 1) * accountPageSize), total: items.length } as AccountPage<T>;
  }
  const { data, error } = await supabase.rpc("admin_account_management", {
    p_view: view, p_search: search.trim().slice(0, 200), p_filter: filter,
    p_offset: Math.max(0, Math.floor(page)) * accountPageSize, p_limit: accountPageSize,
  });
  if (error) throw error;
  if (!data || !Array.isArray(data.items) || typeof data.total !== "number") throw new Error("계정 목록 응답을 확인할 수 없습니다.");
  return data as AccountPage<T>;
}

export function accountManagementError(error: unknown): string {
  const detail = error && typeof error === "object" ? error as { code?: string; message?: string } : {};
  if (detail.code === "PGRST202" || detail.code === "42P01") return "계정 연결 관리 DB 설정이 필요합니다. 운영자에게 알려주세요.";
  if (detail.code === "42501") return "관리 권한 또는 로그인 상태를 확인해 주세요.";
  if (detail.code === "23505") return "이미 연결되었거나 검토 중인 요청이 있습니다. 새로고침 후 확인해 주세요.";
  return detail.message || "처리하지 못했습니다. 연결 상태를 확인하고 다시 시도해 주세요.";
}

export function canAssignEngineer(engineer: ManagedEngineer, member: ManagedMember): boolean {
  return !engineer.owner_id && engineer.status === "approved" && member.providers.includes("kakao") && !member.engineer_id;
}

export function normalizeLinkEmail(value: string): string {
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("올바른 연결용 이메일을 입력하세요.");
  return email;
}

export function validateVerification(method: VerificationMethod, note: string, confirmed: boolean): string {
  if (!confirmed) throw new Error("선택한 프로필과 회원이 같은 사람임을 확인해 주세요.");
  if (!Object.hasOwn(verificationLabels, method)) throw new Error("본인 확인 방법을 선택하세요.");
  const value = note.trim();
  if (value.length < 5 || value.length > 1000) throw new Error("본인 확인 근거를 5~1000자로 입력하세요.");
  return value;
}


export type MemberFilter = "all" | "today" | "recent";

// The existing admin-only RPC returns members newest first. Stop at the date
// boundary, but continue across pages so counts are never limited to page one.
export async function loadMemberOverview(supabase: Pick<SupabaseClient, "rpc">, search = "", now = new Date()) {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  const todayStart = new Date(`${day}T00:00:00+09:00`).getTime();
  const recentStart = todayStart - 6 * 86_400_000;
  const recentMembers: ManagedMember[] = [];
  let total = 0;
  for (let offset = 0; ; offset += 50) {
    const { data, error } = await supabase.rpc("admin_account_management", {
      p_view: "members", p_search: search.trim().slice(0, 200), p_filter: "all", p_offset: offset, p_limit: 50,
    });
    if (error) throw error;
    if (!data || !Array.isArray(data.items) || typeof data.total !== "number") throw new Error("회원 목록 응답을 확인할 수 없습니다.");
    total = data.total;
    const rows = data.items as ManagedMember[];
    recentMembers.push(...rows.filter((member) => {
      const created = new Date(member.created_at).getTime();
      return created >= recentStart && created <= now.getTime();
    }));
    if (!rows.length || offset + rows.length >= total || new Date(rows.at(-1)!.created_at).getTime() < recentStart) break;
  }
  return { total, recentMembers, todayMembers: recentMembers.filter((member) => new Date(member.created_at).getTime() >= todayStart) };
}
