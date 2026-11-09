import type { AdminActivity } from "./admin-activity";
import type { SupabaseClient } from "@supabase/supabase-js";

export type DashboardTab = "venues" | "engineers" | "requests" | "corrections" | "history";
export type DashboardData = {
  adminActivity: AdminActivity[] | null;
  venues: number | null;
  engineers: number | null;
  pendingEngineers: number | null;
  pendingUpdates: number | null;
  pendingCorrections: number | null;
  recentVenues: Array<{ id: string; name: string; area_label: string | null; updated_at: string | null }> | null;
  traffic: Array<{ day: string; views: number }> | null;
  today: string;
  loadedAt: string;
  errors: string[];
};

export async function loadAdminDashboard(supabase: SupabaseClient): Promise<DashboardData> {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const since = new Date(`${today}T00:00:00+09:00`);
  since.setUTCDate(since.getUTCDate() - 29);
  const sinceDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(since);
  const results = await Promise.allSettled([
    supabase.from("venues").select("id", { count: "exact", head: true }),
    supabase.from("engineers").select("id", { count: "exact", head: true }).eq("status", "approved").eq("is_public", true).eq("consent_confirmed", true),
    supabase.from("engineers").select("id", { count: "exact", head: true }).eq("status", "pending").not("user_id", "is", null),
    supabase.from("engineer_profile_updates").select("engineer_id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("venue_correction_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("venues").select("id,name,area_label,updated_at").order("updated_at", { ascending: false, nullsFirst: false }).limit(5),
    supabase.from("site_daily_pageviews").select("day,views").gte("day", sinceDay).lte("day", today).order("day"),
    supabase.rpc("list_admin_activity"),
  ]);
  const errors: string[] = [];
  const labels = ["공연장", "공개 엔지니어", "등록 요청", "수정 요청", "정정 요청", "최근 수정 목록", "접속량", "관리자 최근 접속"];
  const read = (index: number) => {
    const result = results[index];
    if (result.status === "rejected" || result.value.error) {
      // An unapplied analytics migration is a setup state, not a zero count.
      if (index !== 6) errors.push(labels[index]);
      return null;
    }
    return result.value;
  };
  const values = results.map((_, index) => read(index));
  return {
    adminActivity: (values[7]?.data ?? null) as DashboardData["adminActivity"],
    venues: values[0]?.count ?? null,
    engineers: values[1]?.count ?? null,
    pendingEngineers: values[2]?.count ?? null,
    pendingUpdates: values[3]?.count ?? null,
    pendingCorrections: values[4]?.count ?? null,
    recentVenues: (values[5]?.data ?? null) as DashboardData["recentVenues"],
    traffic: (values[6]?.data ?? null) as DashboardData["traffic"],
    today, loadedAt: new Date().toISOString(), errors,
  };
}
