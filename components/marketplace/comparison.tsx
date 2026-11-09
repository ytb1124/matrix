"use client";

import type { VenueSummary } from "@/lib/venue-data";

import { X } from "lucide-react";
import { marketplaceCapacity, marketplaceHasBandKit, marketplaceHasEngineer } from "@/components/marketplace/venue-card";

export function MarketplaceComparison({ venues, onClose }: { venues: VenueSummary[]; onClose: () => void }) {
  const rows: Array<[string, (venue: VenueSummary) => React.ReactNode]> = [
    ["지역", (venue) => venue.area],
    ["수용 인원", (venue) => marketplaceCapacity(venue) ?? "정보 없음"],
    ["평일 대관료", (venue) => venue.prices.weekday ?? "확인 필요"],
    ["음향 엔지니어", (venue) => marketplaceHasEngineer(venue) ? "상주" : "확인 필요"],
    ["밴드 악기", (venue) => marketplaceHasBandKit(venue) ? "이용 가능" : "확인 필요"],
    ["음향 콘솔", (venue) => venue.audio.console ?? "확인 필요"],
    ["메인 PA", (venue) => venue.audio.mainPa ?? "확인 필요"],
  ];
  return <div className="market-compare-backdrop" role="dialog" aria-modal="true" aria-label="공연장 비교">
    <section className="market-compare-dialog">
      <header><div><p>COMPARE SPACES</p><h2>공연장 {venues.length}곳 비교</h2></div><button type="button" onClick={onClose} aria-label="비교 닫기"><X /></button></header>
      <div className="market-compare-table"><table><thead><tr><th>항목</th>{venues.map((venue) => <th key={venue.slug}>{venue.name}</th>)}</tr></thead><tbody>{rows.map(([label, value]) => <tr key={label}><th>{label}</th>{venues.map((venue) => <td key={venue.slug}>{value(venue)}</td>)}</tr>)}</tbody></table></div>
    </section>
  </div>;
}
