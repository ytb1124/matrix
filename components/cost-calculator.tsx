"use client";

import { useMemo, useState } from "react";
import { formatWon, type Venue } from "@/lib/venues";

export function CostCalculator({ venue }: { venue: Venue }) {
  const [basis, setBasis] = useState<"weekday" | "weekend">(venue.prices.weekdayMin !== null ? "weekday" : "weekend");
  const [vat, setVat] = useState(false);
  const base = basis === "weekday" ? venue.prices.weekdayMin : venue.prices.weekendMin;
  const total = useMemo(() => base === null ? null : Math.round(base * (vat && venue.prices.taxIncluded === false ? 1.1 : 1)), [base, vat, venue.prices.taxIncluded]);
  return (
    <section className="cost-calculator">
      <h2>대관료 계산</h2><p>공개된 기본 대관료 기준입니다.</p>
      <div className="cost-tabs"><button onClick={() => setBasis("weekday")} aria-pressed={basis === "weekday"} className={basis === "weekday" ? "active" : ""}>평일</button><button onClick={() => setBasis("weekend")} aria-pressed={basis === "weekend"} className={basis === "weekend" ? "active" : ""}>주말</button></div>
      {base === null ? <div className="cost-unavailable">세부 비용은 공연장 문의 필요</div> : <><div className="cost-line"><span>기본 대관료</span><b>{formatWon(base)}</b></div>{venue.prices.taxIncluded === false && <label className="cost-vat"><span>VAT 10% 포함</span><input type="checkbox" checked={vat} onChange={(event) => setVat(event.target.checked)} /></label>}<div className="cost-total"><span>예상 최소 비용</span><strong>{formatWon(total)}</strong></div></>}
    </section>
  );
}
