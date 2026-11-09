"use client";

import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ArrowRight, Users } from "lucide-react";
import { loadMemberOverview, type MemberFilter } from "@/lib/account-management";

export function AdminMemberStatus({ supabase, refreshKey, onMembers }: { supabase: SupabaseClient; refreshKey?: string; onMembers: (filter: MemberFilter) => void }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof loadMemberOverview>> | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    void loadMemberOverview(supabase).then((result) => {
      if (active) { setData(result); setError(false); }
    }).catch(() => { if (active) { setData(null); setError(true); } });
    return () => { active = false; };
  }, [supabase, refreshKey]);
  const rows: { label: string; filter: MemberFilter; value?: number }[] = [
    { label: "전체 회원", filter: "all", value: data?.total },
    { label: "신규 가입 · 오늘", filter: "today", value: data?.todayMembers.length },
    { label: "최근 가입한 회원 · 7일", filter: "recent", value: data?.recentMembers.length },
  ];
  return <section className="ta-card ta-members">
    <div className="ta-card-heading"><div><h2>회원 현황</h2><p>실제 가입 계정 · 한국 시간 기준</p></div><Users size={20} /></div>
    <div className="ta-member-rows">{rows.map(({ label, filter, value }) => <button type="button" key={filter} onClick={() => onMembers(filter)} aria-label={`${label} 회원 목록 보기`}><span>{label}</span><span className="ta-member-count"><b>{value == null ? error ? "확인 필요" : "불러오는 중" : `${value.toLocaleString("ko-KR")}명`}</b><ArrowRight size={14} /></span></button>)}</div>
    <p className="ta-muted-note" role={error ? "alert" : undefined}>{error ? "회원 현황을 불러오지 못했습니다. 새로고침 후 다시 시도해 주세요." : "각 항목을 누르면 해당 회원 목록을 볼 수 있습니다. 최근 7일은 오늘을 포함합니다."}</p>
  </section>;
}
