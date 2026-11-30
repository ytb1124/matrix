"use client";

import type { VenueSummary } from "@/lib/venue-data";

import { PublicImage } from "@/components/public-image";
import { useState } from "react";
import { Check, GitCompareArrows } from "lucide-react";
import { VenueCover } from "@/components/venue-cover";
import { FavoriteButton } from "@/components/favorite-button";
import { formatWon } from "@/lib/venues";

export type MarketplaceDay = "weekday" | "friday" | "saturday" | "sunday";

export const MARKETPLACE_DAY_LABEL: Record<MarketplaceDay, string> = {
  weekday: "평일",
  friday: "금요일",
  saturday: "토요일",
  sunday: "일요일",
};

export function marketplacePrice(venue: VenueSummary, day: MarketplaceDay) {
  if (day === "weekday") return venue.prices.weekdayMin;
  if (day === "friday") return venue.prices.fridayMin ?? null;
  if (day === "saturday") return venue.prices.saturdayMin ?? null;
  return venue.prices.sundayMin ?? null;
}

export function marketplaceCapacity(venue: VenueSummary) {
  const values = [
    venue.seatedCapacity ? `좌석 ${venue.seatedCapacity.toLocaleString("ko-KR")}명` : null,
    venue.standingCapacity ? `스탠딩 ${venue.standingCapacity.toLocaleString("ko-KR")}명` : null,
  ].filter(Boolean);
  if (values.length) return values.join(" · ");
  return venue.capacity ? `최대 ${venue.capacity.toLocaleString("ko-KR")}명` : null;
}

export const marketplaceHasBandKit = (venue: VenueSummary) => Boolean(venue.backline.drums && venue.backline.guitarAmp && venue.backline.bassAmp);
export const marketplaceHasEngineer = (venue: VenueSummary) => venue.staff.soundEngineer === true || venue.staff.houseEngineerAvailable === true;

export function VenuePhoto({ venue, compact = false }: { venue: VenueSummary; compact?: boolean }) {
  const [failed, setFailed] = useState(false);
  const image = venue.images?.[0];
  if (!image || failed) return <VenueCover name={venue.name} accent={venue.accent} compact={compact} />;
  return <PublicImage sizes={compact ? "(max-width: 767px) 150px, 300px" : "(max-width: 760px) 100vw, (max-width: 1100px) 50vw, 400px"} src={image} alt={compact ? "" : `${venue.name} 공연장`} onError={() => setFailed(true)} />;
}

export function MarketplaceVenueCard({ venue, day, selected = false, onCompare }: { venue: VenueSummary; day: MarketplaceDay; selected?: boolean; onCompare?: () => void }) {
  const price = marketplacePrice(venue, day);
  const capacity = marketplaceCapacity(venue);
  const facts = [venue.audio.console, marketplaceHasEngineer(venue) ? "음향 엔지니어 이용 가능" : null, marketplaceHasBandKit(venue) ? "밴드 악기 구비" : null].filter(Boolean);

  return <article className={`market-venue-card${selected ? " is-selected" : ""}`}>
    <div className="market-card-photo">
      <a href={`/venues/${venue.slug}`} aria-label={`${venue.name} 상세 보기`}><VenuePhoto venue={venue} /></a>
      {venue.id && <FavoriteButton kind="venue" id={venue.id} name={venue.name} />}
      {onCompare && <button type="button" className="market-card-compare" onClick={onCompare} aria-label={selected ? `${venue.name} 비교에서 제외` : `${venue.name} 비교에 추가`} aria-pressed={selected}>
        {selected ? <Check /> : <GitCompareArrows />}
      </button>}
      {venue.registrationStatus === "registered" && (
        <span className="market-card-verified"><Check aria-hidden="true" />지자체 등록 공연장</span>
      )}
    </div>
    <div className="market-card-copy">
      <div className="market-card-title-row"><a href={`/venues/${venue.slug}`}>{venue.name}</a></div>
      <p className="market-card-place">{[venue.area === "기타" ? null : venue.area, venue.neighborhood && venue.neighborhood !== venue.area ? venue.neighborhood : null, capacity].filter(Boolean).join(" · ")}</p>
      <p className="market-card-price">
        {price === null ? <strong className="market-card-price-unknown">대관료 문의</strong> : <><strong>{formatWon(price)}</strong><span>부터</span></>}
        {!onCompare && <small>{`${MARKETPLACE_DAY_LABEL[day]} 대관료 기준`}</small>}
      </p>
      <p className="market-card-type">{venue.type}</p>
      {facts.length > 0 && <p className="market-card-facts" title={facts.join(" · ")}>{facts.join(" · ")}</p>}
    </div>
  </article>;
}
