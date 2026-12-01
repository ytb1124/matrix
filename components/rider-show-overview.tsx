import Link from "next/link";
import { RiderShowExport } from "@/components/rider-show-export";
import { collectPerformerRequests, collectRehearsals, collectRiderShows, type RiderFileEntry, type RiderShow } from "@/lib/rider-show-overview";

function TeamLink({ team }: { team: RiderFileEntry }) {
  return <Link href={`/tools/rider/${encodeURIComponent(team.id)}`}>{team.show?.artist?.trim() || team.title || "제목 없는 팀"}</Link>;
}

export function RiderShowOverview({ files, onAddTeam }: { files: RiderFileEntry[]; onAddTeam: (show: RiderShow, opener: HTMLButtonElement) => void }) {
  const shows = collectRiderShows(files);
  return <details className="rw-production">
    <summary>여러 팀의 공연 자료 모아보기</summary>
    <p>공연명과 공연 날짜가 같은 문서를 모아 봅니다. 열람 권한이 있는 문서만 표시되며, 같은 공연으로 묶어도 공유 권한은 바뀌지 않습니다.</p>
    {!shows.length && <p>문서의 공연 정보에서 공연명과 날짜를 입력하면 여기에 표시됩니다.</p>}
    {shows.map(show => {
      const slots = collectRehearsals(show);
      const hasOrder = show.teams.some(team => team.show?.order?.toString().trim());
      const hasSong = show.teams.some(team => team.show?.song?.trim());
      const hasTime = show.teams.some(team => team.show?.showStart);
      const hasCrew = show.teams.some(team => team.show?.contacts?.some(person => person.name?.trim()));
      const equipmentRows = show.teams.map(team => ({
        team,
        equipment: collectPerformerRequests(team),
      })).filter(row => row.equipment.length);
      return <details key={show.key} className="rw-show">
        <summary><strong>{show.title}</strong><span>{show.date} · {show.teams.length}팀</span></summary>
        <div className="rw-show-actions">
          <RiderShowExport show={show} />
          <button type="button" onClick={event => onAddTeam(show, event.currentTarget)}>이 공연에 팀 추가</button>
        </div>
        <h4>{hasOrder ? "공연 순서" : "팀 라이더"}</h4>
        <div className="rw-show-table"><table><thead><tr>{hasOrder && <th>순서</th>}<th>팀</th>{hasSong && <th>곡</th>}{hasTime && <th>공연 시간</th>}{hasCrew && <th>담당</th>}</tr></thead><tbody>
          {show.teams.map(team => <tr key={team.id}>
            {hasOrder && <td>{team.show?.order || "—"}</td>}<td><TeamLink team={team} /></td>
            {hasSong && <td>{team.show?.song || "—"}</td>}
            {hasTime && <td>{team.show?.showStart ? `${team.show.showStart}${team.show.showEnd ? `–${team.show.showEnd}` : ""}` : "—"}</td>}
            {hasCrew && <td>{team.show?.contacts?.filter(person => person.name?.trim()).map(person => `${person.role} ${person.name}`).join(" · ") || "—"}</td>}
          </tr>)}
        </tbody></table></div>
        {slots.length > 0 && <>
          <h4>일정</h4>
          <div className="rw-show-table"><table><thead><tr><th>날짜</th><th>시간</th><th>팀</th><th>일정</th></tr></thead><tbody>
            {slots.map((slot, index) => <tr key={`${slot.team.id}:${slot.id || index}`}>
              <td>{slot.date}</td><td>{slot.start}{slot.end ? `–${slot.end}` : ""}</td>
              <td><TeamLink team={slot.team} /></td><td>{slot.label || "일정"}</td>
            </tr>)}
          </tbody></table></div>
        </>}
        {equipmentRows.length > 0 && <>
          <h4>출연자별 요청</h4>
          <div className="rw-show-table"><table><thead><tr><th>팀</th><th>출연자와 준비 사항</th></tr></thead><tbody>
            {equipmentRows.map(({ team, equipment }) => <tr key={team.id}>
              <td><TeamLink team={team} /></td>
              <td>{equipment.map(person => <div key={person.index}>
                <strong>{person.label}</strong>
                {person.equipment && <div>장비 · {person.equipment}</div>}
                {person.monitor && <div>모니터 장비 · {person.monitor}</div>}
                {person.request && <div>요청 · {person.request}</div>}
                {person.note && <div>비고 · {person.note}</div>}
              </div>)}</td>
            </tr>)}
          </tbody></table></div>
        </>}
      </details>;
    })}
  </details>;
}
