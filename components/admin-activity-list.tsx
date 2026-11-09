import { ShieldCheck } from "lucide-react";
import { formatAdminIdentity } from "@/lib/admin-identity";
import { formatKst } from "@/lib/date-format";
import type { AdminActivity } from "@/lib/admin-activity";

export function AdminActivityList({ events, loading }: {
  events: AdminActivity[] | null | undefined;
  loading: boolean;
}) {
  const latest = events?.find((event) => event.last_seen_at);
  return <section className="ta-card ta-logins">
    <div className="ta-card-heading"><div><h2>관리자 최근 접속</h2><p>계정별 최근 접속 · 최근 활동순</p></div><ShieldCheck size={20} /></div>
    {events?.length ? <>
      {latest && <div className="ta-latest-login">
        <span className="ta-login-avatar" aria-hidden="true">{latest.display_name.slice(0, 1)}</span>
        <div><small>가장 최근 활동한 관리자</small><strong>{formatAdminIdentity(latest.display_name, latest.email)}</strong><time dateTime={latest.last_seen_at ?? undefined}>{formatKst(latest.last_seen_at) || "시각 확인 필요"}</time></div>
      </div>}
      <div className="ta-login-table-wrap"><table className="ta-login-table"><caption className="sr-only">관리자 계정별 최근 접속</caption><thead><tr><th>관리자</th><th>최근 접속 시각</th></tr></thead><tbody>{events.map((event) => <tr key={event.user_id}><td><strong>{formatAdminIdentity(event.display_name, event.email)}</strong></td><td><time dateTime={event.last_seen_at ?? undefined}>{formatKst(event.last_seen_at) || "기록 시작 전"}</time></td></tr>)}</tbody></table></div>
      <div className="ta-card-foot">한국 시간 기준 · 초기 시각은 기존 로그인·수정 기록 중 최근 시각입니다. 이후 접속·화면 복귀·작업 시 최대 1분 간격으로 갱신됩니다.</div>
    </> : <div className="ta-empty ta-login-empty"><ShieldCheck size={28} /><strong>{loading ? "접속 기록을 확인하고 있어요" : events == null ? "접속 기록을 불러오지 못했어요" : "아직 관리자 최근 접속이 없어요"}</strong><p>{events == null && !loading ? "새로고침 후에도 계속되면 관리자 권한과 연결 상태를 확인해 주세요." : "관리자가 화면에 접속하면 최근 활동 기록을 시작합니다."}</p></div>}
  </section>;
}
