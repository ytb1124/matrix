/* eslint-disable @next/next/no-html-link-for-pages */
"use client";

import { useLanguage } from "@/components/language-provider";
import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import toolPage from "./tool-page.module.css";
import {
  breakEvenDays, breakEvenFields, breakEvenSharePath, breakEvenVenueCost, calculateBreakEven, parseBreakEvenState,
  type BreakEvenDay, type BreakEvenField, type BreakEvenState, type BreakEvenVenue,
} from "@/lib/break-even";
import { formatWon } from "@/lib/venues";
import styles from "@/app/tools/break-even/page.module.css";

export function BreakEvenCalculator({ venues, initial }: { venues: BreakEvenVenue[]; initial: BreakEvenState }) {
  const { href, t } = useLanguage();
  const [state, setState] = useState(initial);
  const [shareUrl, setShareUrl] = useState("");
  const [message, setMessage] = useState("");
  const venue = venues.find((item) => item.slug === state.venue);
  const { invalid, result } = calculateBreakEven(state.inputs);
  const rateText = state.day === "weekday" || state.day === "friday" ? venue?.prices.weekday : venue?.prices.weekend;
  const referenceCost = breakEvenVenueCost(venue, state.day);

  function update(next: BreakEvenState) {
    setState(next);
    setShareUrl("");
    setMessage("");
  }
  function selectVenue(slug: string, day: BreakEvenDay) {
    const sameVenue = slug === state.venue;
    const nextVenue = venues.find((item) => item.slug === slug);
    const cost = breakEvenVenueCost(nextVenue, day);
    update({
      venue: slug,
      day,
      inputs: {
        ...state.inputs,
        venueCost: sameVenue && !slug ? state.inputs.venueCost : cost === null ? "" : String(cost),
        capacity: sameVenue ? state.inputs.capacity : "",
      },
    });
  }
  async function share() {
    const url = new URL(href(breakEvenSharePath(state)), window.location.origin).href;
    setShareUrl(url);
    try {
      await navigator.clipboard.writeText(url);
      setMessage("계산 조건을 담은 링크를 복사했습니다.");
    } catch {
      setMessage("아래 링크를 선택해 복사해 주세요.");
    }
  }
  function field(key: BreakEvenField) {
    const config = breakEvenFields[key];
    return <label className={styles.field} key={key}>
      <span>{config.label}{key === "capacity" && " (선택)"}</span>
      <div><input type="number" inputMode={key === "feePercent" ? "decimal" : "numeric"}
        min={key === "teams" ? 1 : 0} max={config.max} step={key === "feePercent" ? "0.01" : "1"}
        value={state.inputs[key]} aria-invalid={invalid.includes(key)}
        placeholder={key === "venueCost" ? "전체 대관비 입력" : key === "capacity" ? "미입력" : "0"}
        onChange={(event) => update({ ...state, inputs: { ...state.inputs, [key]: event.target.value } })} />
        <span>{config.unit}</span></div>
    </label>;
  }

  return <main className={toolPage.shell}>
    <header className={toolPage.heading}>
      <a className={toolPage.back} href="/toolkit"><ArrowLeft aria-hidden="true" />Audio Toolkit</a>
      <h1>우리 공연, 몇 명 와야 적자 안 날까?</h1>
      <p>대관료와 제작비, 티켓 가격을 넣어 손익분기 관객 수를 계산해 보세요.</p>
    </header>
    <div className={styles.layout}>
      <div className={styles.form}>
        <section className={styles.section}>
          <h2>공연장과 대관료</h2>
          <div className={styles.fields}>
            <label className={styles.field}><span>공연장</span><select value={state.venue} onChange={(event) => selectVenue(event.target.value, state.day)}>
              <option value="">직접 입력</option>{venues.map((item) => <option value={item.slug} key={item.slug}>{item.name}</option>)}
            </select></label>
            <label className={styles.field}><span>대관 요일</span><select value={state.day} onChange={(event) => selectVenue(state.venue, event.target.value as BreakEvenDay)}>
              {Object.entries(breakEvenDays).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
            </select></label>
          </div>
          {venue && <div className={styles.reference}>
            <a href={`/venues/${encodeURIComponent(venue.slug)}#venue-sources`}>{venue.name} 요금·출처 확인</a>
            <p>{rateText || "선택한 요일의 요금 안내가 없습니다."}</p>
            {venue.prices.rentalHours && <p>{venue.prices.rentalHours}</p>}
            <p>{referenceCost === null ? "전체 대관비를 확인한 뒤 직접 입력해 주세요." : `공개 최저가 기준 ${formatWon(referenceCost)}을 참고할 수 있습니다.`}
              {venue.prices.taxIncluded === false ? (referenceCost === null ? " 공개 요금은 VAT 별도입니다." : " 참고 금액에 VAT 10%를 더했습니다.") : venue.prices.taxIncluded === true ? " 공개 요금은 VAT 포함입니다." : " VAT 포함 여부를 확인해 주세요."}</p>
            {state.day === "weekday" && <p>평일 참고가는 금요일·시간당 요금이 함께 등록된 자료의 최저가일 수 있습니다. 실제 이용일의 전체 금액으로 수정해 주세요.</p>}
            {venue.prices.notes && <p>{venue.prices.notes}</p>}
            {(venue.seatedCapacity || venue.standingCapacity || venue.capacity) && <p>
              등록 수용 인원 {venue.seatedCapacity ? `좌석 ${venue.seatedCapacity}명 ` : ""}
              {venue.standingCapacity ? `스탠딩 ${venue.standingCapacity}명` : ""}
              {!venue.seatedCapacity && !venue.standingCapacity ? `${venue.capacity}명` : ""}. 판매 가능한 입장권 수는 아래에 직접 입력해 주세요.
            </p>}
          </div>}
          <div className={styles.fields}>{field("venueCost")}{field("audioCost")}{field("equipmentCost")}{field("otherCost")}</div>
          <p className={styles.help}>각 비용에는 실제 지출할 세금·추가시간 비용을 포함해 주세요. 대관료에 포함된 장비와 인건비는 중복해서 더하지 않습니다.</p>
        </section>
        <section className={styles.section}>
          <h2>티켓과 관객</h2>
          <div className={styles.fields}>{field("ticketPrice")}{field("attendance")}{field("perAttendeeCost")}{field("feePercent")}{field("capacity")}{field("teams")}</div>
          <p className={styles.help}>추가 비용은 관객마다 발생하는 음료·소모품 등을 입력합니다. 수수료는 전체 티켓 매출에 적용하고 원 단위로 반올림합니다.</p>
        </section>
      </div>
      <aside className={styles.results} aria-label="손익 계산 결과">
        <section className={styles.summary} aria-live="polite">
          <h2>손익분기 관객 수</h2>
          {result ? <>
            <strong className={styles.number}>{result.breakEvenAttendance === null ? "도달 불가" : `${result.breakEvenAttendance.toLocaleString("ko-KR")}명`}</strong>
            <p>{result.contributionPerTicket <= 0 ? "티켓 가격에서 수수료와 관객당 비용을 빼면 남는 금액이 없습니다." : `티켓 1장당 ${formatWon(result.contributionPerTicket)}을 고정비 충당에 사용합니다.`}</p>
            {result.exceedsCapacity && <p className={styles.warning}>판매 가능한 입장권 수보다 손익분기 관객 수가 많습니다.</p>}
            <dl><div><dt>고정비 합계</dt><dd>{formatWon(result.fixedCost)}</dd></div>
              <div><dt>예상 티켓 매출</dt><dd>{formatWon(result.selected.revenue)}</dd></div>
              <div><dt>판매 수수료·관객당 비용</dt><dd>{formatWon(Math.round(result.selected.sellingFee + result.selected.variableCost))}</dd></div>
              <div className={styles.profit}><dt>{`${state.inputs.attendance}명 입장 시 예상 손익`}</dt><dd>{formatWon(result.selected.profit)}</dd></div>
            </dl>
            {result.selected.exceedsCapacity && <p className={styles.warning}>예상 관객이 판매 가능한 입장권 수를 초과합니다.</p>}
            {Number(state.inputs.teams) > 1 && <p>팀당 고정비 {formatWon(result.fixedCostPerTeam)} · 예상 적자 분담 {formatWon(result.deficitPerTeam)}<br />동일 비율로 나누고 원 단위로 올림한 금액입니다.</p>}
          </> : <p className={styles.warning}>{invalid.map((key) => t(breakEvenFields[key].label)).join(", ")} 항목에 올바른 값을 입력해 주세요. 비용이 없으면 0을 입력합니다.</p>}
        </section>
        {result && <section className={styles.section}>
          <h2>관객 수에 따른 예상 손익</h2>
          <table className={styles.table}><thead><tr><th scope="col">유료 관객</th><th scope="col">예상 손익</th></tr></thead><tbody>
            {result.scenarios.map((item) => <tr key={item.attendance}><th scope="row">{`${item.attendance}명`}{item.exceedsCapacity && <small>판매 가능 수량 초과</small>}</th><td>{formatWon(item.profit)}</td></tr>)}
          </tbody></table>
          <p className={styles.help}>예상 손익 = 티켓 매출 − 판매 수수료 − 관객당 비용 − 고정비</p>
        </section>}
        <div className={styles.actions}><button type="button" disabled={!result} onClick={() => void share()}>계산 링크 복사</button>
          <button type="button" className={styles.reset} onClick={() => update(parseBreakEvenState(new URLSearchParams({ venue: state.venue, day: state.day }), venues))}>입력 초기화</button></div>
        {message && <p role="status" className={styles.help}>{message}</p>}
        {shareUrl && <label className={styles.share}><span>공유 링크</span><input readOnly value={shareUrl} onFocus={(event) => event.target.select()} /></label>}
        <p className={styles.help}>공유 링크에는 입력한 금액과 관객 수가 포함됩니다.</p>
      </aside>
    </div>
  </main>;
}
