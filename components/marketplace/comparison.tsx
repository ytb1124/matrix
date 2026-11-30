"use client";

import { useLanguage } from "@/components/language-provider";
import type { VenueSummary } from "@/lib/venue-data";

import { ChevronRight, Link2, X } from "lucide-react";
import { useState } from "react";
import { MARKETPLACE_DAY_LABEL, VenuePhoto, marketplaceCapacity, marketplaceHasBandKit, marketplaceHasEngineer, marketplacePrice, type MarketplaceDay } from "@/components/marketplace/venue-card";
import { formatWon } from "@/lib/venues";

export function MarketplaceComparison({ venues, day, sharePath, onClose }: { venues: VenueSummary[]; day: MarketplaceDay; sharePath: string; onClose: () => void }) {
  const { href } = useLanguage();
  const [message, setMessage] = useState("");
  const [fallbackUrl, setFallbackUrl] = useState("");
  async function copyComparison() {
    const url = new URL(href(sharePath), window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setFallbackUrl("");
      setMessage("선택한 공연장과 대관 요일이 담긴 주소를 복사했습니다.");
    } catch {
      setFallbackUrl(url);
      setMessage("아래 주소를 선택해 복사해 주세요.");
    }
  }
  const rows: Array<[string, (venue: VenueSummary) => React.ReactNode]> = [
    ["지역", (venue) => venue.area],
    ["수용 인원", (venue) => marketplaceCapacity(venue) ?? "정보 없음"],
    [`${MARKETPLACE_DAY_LABEL[day]} 대관료`, (venue) => {
      const price = marketplacePrice(venue, day);
      const basis = day === "weekday" || day === "friday" ? venue.prices.weekday : venue.prices.weekend;
      return <><strong>{price == null ? "대관료 문의" : `${formatWon(price)}부터`}</strong>{basis && <small>{basis}</small>}</>;
    }],
    ["대관 시간", (venue) => venue.prices.rentalHours || "확인 필요"],
    ["부가세", (venue) => venue.prices.taxIncluded === true ? "포함" : venue.prices.taxIncluded === false ? "별도" : "확인 필요"],
    ["음향 엔지니어", (venue) => marketplaceHasEngineer(venue) ? "이용 가능 · 비용 문의" : venue.staff.soundEngineer === false && venue.staff.houseEngineerAvailable === false ? "미제공" : "확인 필요"],
    ["밴드 악기", (venue) => marketplaceHasBandKit(venue) ? "이용 가능" : "확인 필요"],
    ["음향 콘솔", (venue) => venue.audio.console ?? "확인 필요"],
    ["메인 PA", (venue) => venue.audio.mainPa ?? "확인 필요"],
    ["추가 요금·조건", (venue) => venue.prices.notes || "확인 필요"],
    ["정보 수정일", (venue) => venue.updatedAt?.slice(0, 10) || "확인 필요"],
  ];
  return <div className="market-compare-backdrop" role="dialog" aria-modal="true" aria-label="공연장 비교">
    <section className="market-compare-dialog">
      <header>
        <h2>공연장 {venues.length}곳 비교</h2>
        <button type="button" onClick={onClose} aria-label="비교 닫기"><X aria-hidden="true" /></button>
      </header>
      <div className="market-compare-table" tabIndex={0} role="region" aria-label="공연장 비교">
        <table data-venues={venues.length}>
          <thead><tr>
            <th scope="col">항목</th>
            {venues.map(venue => (
              <th scope="col" key={venue.slug}>
                <a href={`/venues/${encodeURIComponent(venue.slug)}`}>
                  <span className="market-compare-photo" aria-hidden="true"><VenuePhoto venue={venue} compact /></span>
                  <span>{venue.name}<ChevronRight aria-hidden="true" /></span>
                </a>
              </th>
            ))}
          </tr></thead>
          <tbody>{rows.map(([label, value]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              {venues.map(venue => <td key={venue.slug}>{value(venue)}</td>)}
            </tr>
          ))}</tbody>
        </table>
      </div>
      <footer className="market-comparison-share">
        <p>공연장마다 이용 시간과 포함 항목이 다릅니다. 최종 금액과 장비 이용 조건은 공연장에 확인해 주세요.</p>
        <button type="button" onClick={() => void copyComparison()}><Link2 aria-hidden="true" />비교 링크 복사</button>
        <span role="status">{message}</span>
        {fallbackUrl && <input aria-label="복사할 공연장 비교 주소" readOnly value={fallbackUrl} onFocus={event => event.target.select()} />}
      </footer>
    </section>
  </div>;
}
