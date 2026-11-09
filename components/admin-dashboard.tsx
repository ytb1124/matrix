"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ArrowRight, Building2, CalendarDays, ChartNoAxesCombined, CircleHelp, Clock3, Database, FileCheck2, LayoutDashboard, RefreshCw, ShieldCheck, Users } from "lucide-react";
import { AdminPushSettings } from "@/components/admin-push-settings";
import { AdminMemberStatus } from "@/components/admin-member-status";
import type { MemberFilter } from "@/lib/account-management";
import { AdminChangeHistory } from "@/components/admin-change-history";
import { AdminActivityList } from "@/components/admin-activity-list";
import { loadAdminActivity, activityUpdatedEvent } from "@/lib/admin-activity";
import { formatKst } from "@/lib/date-format";
import { loadAdminDashboard, type DashboardData, type DashboardTab } from "@/lib/admin-dashboard";

// Card surfaces and blue theme adapted from Tailwind Admin (MIT).
// Source and license: vendor/tailwind-admin/README.md and LICENSE.md.
function CardBox({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`ta-card ${className}`}>{children}</section>;
}

export function AdminDashboard({ supabase, onNavigate, onMembers }: { supabase: SupabaseClient; onMembers: (filter: MemberFilter) => void; onNavigate: (tab: DashboardTab, venueId?: string) => void }) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [days, setDays] = useState<7 | 30>(7);
  const refresh = async () => {
    try { setData(await loadAdminDashboard(supabase)); setError(false); }
    catch { setError(true); }
    finally { setLoading(false); }
  };
  useEffect(() => {
    let active = true;
    void loadAdminDashboard(supabase)
      .then((next) => { if (active) { setData(next); setError(false); } })
      .catch(() => { if (active) setError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [supabase]);
  useEffect(() => {
    let active = true;
    const refreshActivity = () => {
      if (document.visibilityState !== "visible") return;
      void loadAdminActivity(supabase).then((rows) => {
        if (active) setData((current) => current ? { ...current, adminActivity: rows } : current);
      }).catch(() => { /* Keep the last confirmed activity list on temporary errors. */ });
    };
    const timer = setInterval(refreshActivity, 30_000);
    window.addEventListener(activityUpdatedEvent, refreshActivity);
    window.addEventListener("focus", refreshActivity);
    return () => { active = false; clearInterval(timer); window.removeEventListener(activityUpdatedEvent, refreshActivity); window.removeEventListener("focus", refreshActivity); };
  }, [supabase]);
  const traffic = data?.traffic;
  const today = data?.today;
  const daily = Array.from({ length: days }, (_, index) => {
    const date = new Date(`${today ?? new Date().toISOString().slice(0, 10)}T00:00:00+09:00`);
    date.setUTCDate(date.getUTCDate() - (days - index - 1));
    const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
    return { day, views: traffic?.find((row) => row.day === day)?.views ?? 0 };
  });
  const trafficReady = Boolean(traffic?.length);
  const totalViews = daily.reduce((sum, row) => sum + row.views, 0);
  const maxViews = Math.max(1, ...daily.map((row) => row.views));
  const count = (value: number | null | undefined) => loading && !data ? "불러오는 중" : value == null ? "확인 필요" : value.toLocaleString("ko-KR");
  const summaries = [
    { title: "등록된 공연장", value: data?.venues, detail: "전체 공연장 데이터", icon: Building2, tone: "blue", tab: "venues" as const },
    { title: "공개 엔지니어", value: data?.engineers, detail: "승인 · 공개 동의 완료", icon: Users, tone: "cyan", tab: "engineers" as const },
    { title: "엔지니어 검토 대기", value: data?.pendingEngineers, detail: "신규 등록 요청", icon: FileCheck2, tone: "violet", tab: "requests" as const },
    { title: "정보 정정 대기", value: data?.pendingCorrections, detail: "공연장 정보 수정 제안", icon: CircleHelp, tone: "amber", tab: "corrections" as const },
  ];
  return <main className="ta-dashboard" aria-busy={loading}>
    <header className="ta-heading"><div><p><LayoutDashboard size={14} /> MATRIX ADMIN</p><h1>운영 대시보드</h1><span>홈페이지의 현황과 확인할 일을 한곳에서 관리하세요.</span></div><button className="ta-refresh" disabled={loading} onClick={() => { setLoading(true); setError(false); void refresh(); }}><RefreshCw size={15} className={loading ? "ta-spin" : ""} />{loading ? "불러오는 중" : "새로고침"}</button></header>
    <div className="ta-sync"><span><i /> Supabase 운영 데이터</span><span>{data ? `${formatKst(data.loadedAt)} 기준 · 한국 시간` : "연결 확인 중"}</span></div>
    {(error || Boolean(data?.errors.length)) && <div className="ta-notice" role="alert">일부 정보를 불러오지 못했습니다. {data?.errors.join(" · ") || "네트워크 연결"}을 확인한 뒤 새로고침해 주세요. 확인되지 않은 값은 숫자로 표시하지 않습니다.</div>}
    <AdminPushSettings supabase={supabase} />
    <div className="ta-stats">{summaries.map(({ title, value, detail, icon: Icon, tone, tab }) => <button className={`ta-stat ta-${tone}`} key={title} onClick={() => onNavigate(tab)}><span className="ta-stat-icon"><Icon size={22} /></span><span className="ta-stat-label">{title}</span><strong className={value == null ? "ta-stat-unavailable" : ""}>{count(value)}</strong><span className="ta-stat-detail">{detail}<ArrowRight size={14} /></span></button>)}</div>
    <div className="ta-grid">
      <CardBox className="ta-traffic"><div className="ta-card-heading"><div><h2>홈페이지 접속량</h2><p>공개 페이지 조회 수 · 한국 시간 기준</p></div><label className="ta-period"><CalendarDays size={14} /><select aria-label="접속량 조회 기간" value={days} onChange={(event) => setDays(Number(event.target.value) as 7 | 30)}><option value={7}>최근 7일</option><option value={30}>최근 30일</option></select></label></div>
        {trafficReady ? <><div className="ta-traffic-total"><strong>{totalViews.toLocaleString("ko-KR")}</strong><span>페이지 조회</span></div><div className="ta-bars" role="img" aria-label={`최근 ${days}일 페이지 조회 수 ${totalViews}회`}>{daily.map((row) => <div className="ta-bar-column" key={row.day}><div className="ta-bar-track"><span style={{ height: `${row.views / maxViews * 100}%` }} title={`${row.day}: ${row.views}회`} /></div><small>{days === 7 || row.day.endsWith("01") || daily.indexOf(row) % 5 === 0 ? row.day.slice(5).replace("-", "/") : ""}</small></div>)}</div><details className="ta-chart-data"><summary>일별 조회 수 보기</summary><ul>{daily.map((row) => <li key={row.day}><span>{row.day}</span><b>{row.views.toLocaleString("ko-KR")}회</b></li>)}</ul></details></> : <div className="ta-empty ta-traffic-empty"><span className="ta-empty-icon"><ChartNoAxesCombined size={30} /></span><strong>{loading && !data ? "접속량을 확인하고 있어요" : data?.traffic === null ? "접속량 수집 연결 대기" : "첫 페이지 조회를 기다리고 있어요"}</strong><p>{data?.traffic === null ? "수집 설정을 연결하면 이곳에 실제 접속 추이가 표시됩니다." : "수집이 시작된 이후의 실제 조회 수만 표시합니다."}</p><span className="ta-badge">{data?.traffic === null ? "연결 준비 중" : "수집 대기"}</span></div>}
        <div className="ta-card-foot">{trafficReady ? "페이지 이동·새로고침을 포함한 조회 수입니다. 방문자 수와는 다릅니다." : "예시 수치는 표시하지 않습니다. 관리자 화면과 개발 환경은 수집에서 제외합니다."}</div>
      </CardBox>
      <CardBox className="ta-tasks"><div className="ta-card-heading"><div><h2>확인할 일</h2><p>검토가 필요한 운영 항목</p></div><Clock3 size={19} /></div><div className="ta-task-list">{[
        { title: "엔지니어 등록 요청", caption: "새로 제출된 프로필 검토", value: data?.pendingEngineers, tab: "requests" as const },
        { title: "엔지니어 수정 요청", caption: "공개 프로필 변경 내용 검토", value: data?.pendingUpdates, tab: "requests" as const },
        { title: "공연장 정보 정정", caption: "제보된 정보와 증빙 확인", value: data?.pendingCorrections, tab: "corrections" as const },
      ].map((item) => <button key={item.title} onClick={() => onNavigate(item.tab)}><span><strong>{item.title}</strong><small>{item.caption}</small></span><b>{count(item.value)}</b><ArrowRight size={15} /></button>)}</div><div className="ta-tip"><ShieldCheck size={18} /><p>운영 정보는 관리자 권한을 확인한 뒤 조회합니다.</p></div></CardBox>
      <CardBox className="ta-recent"><div className="ta-card-heading"><div><h2>최근 수정된 공연장</h2><p>공연장 정보의 마지막 수정 시각</p></div><button className="ta-link" onClick={() => onNavigate("venues")}>전체 보기 <ArrowRight size={14} /></button></div><div className="ta-table-wrap"><table><thead><tr><th>공연장</th><th>지역</th><th>최근 수정</th><th><span className="sr-only">작업</span></th></tr></thead><tbody>{data?.recentVenues?.map((row) => <tr key={row.id}><td><span className="ta-venue-initial">{row.name.slice(0, 1)}</span><strong>{row.name}</strong></td><td>{row.area_label || "미입력"}</td><td>{formatKst(row.updated_at) || "기록 없음"}</td><td><button className="ta-link" onClick={() => onNavigate("venues", row.id)} aria-label={`${row.name} 편집`}>편집 <ArrowRight size={13} /></button></td></tr>)}</tbody></table>{!data?.recentVenues?.length && <p className="ta-table-empty">{loading ? "공연장 정보를 불러오는 중입니다." : data?.recentVenues === null ? "수정 목록을 불러오지 못했습니다." : "등록된 공연장이 없습니다."}</p>}</div><div className="ta-card-foot">수정한 관리자와 변경 내용은 수정 기록에서 확인할 수 있습니다.</div></CardBox>
      <AdminMemberStatus supabase={supabase} refreshKey={data?.loadedAt} onMembers={onMembers} />
      <AdminChangeHistory supabase={supabase} refreshKey={data?.loadedAt} compact onViewAll={() => onNavigate("history")} />
      <AdminActivityList events={data?.adminActivity} loading={loading} />
    </div><footer className="ta-footer"><span><Database size={13} /> 실제 운영 데이터만 표시합니다.</span><span>UI 기반 · Tailwind Admin</span></footer>
  </main>;
}
