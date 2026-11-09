"use client";

import { ChevronDown, SlidersHorizontal } from "lucide-react";
import type { MarketplaceDay } from "@/components/marketplace/venue-card";

type Props = {
  area: string;
  areas: string[];
  venueType: string;
  venueTypes: string[];
  day: MarketplaceDay;
  capacity: number;
  hasCapacity: boolean;
  advancedCount: number;
  onArea: (value: string) => void;
  onVenueType: (value: string) => void;
  onDay: (value: MarketplaceDay) => void;
  onCapacity: (value: number) => void;
  onOpenAdvanced: () => void;
};

function FilterSelect({ label, value, disabled, children, onChange }: { label: string; value: string | number; disabled?: boolean; children: React.ReactNode; onChange: (value: string) => void }) {
  return <label className="market-filter-control">
    <b>{label}</b>
    <select aria-label={label} value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)}>{children}</select>
    <ChevronDown />
  </label>;
}

export function MarketplaceFilterBar(props: Props) {
  return <div className="market-filter-scroll"><div className="market-filter-controls">
    <FilterSelect label="지역" value={props.area} onChange={props.onArea}>{props.areas.map((area) => <option key={area}>{area}</option>)}</FilterSelect>
    <FilterSelect label="공연장 유형" value={props.venueType} onChange={props.onVenueType}>{props.venueTypes.map((type) => <option key={type}>{type}</option>)}</FilterSelect>
    <FilterSelect label="대관 요일" value={props.day} onChange={(value) => props.onDay(value as MarketplaceDay)}>
      <option value="weekday">평일</option><option value="friday">금요일</option><option value="saturday">토요일</option><option value="sunday">일요일</option>
    </FilterSelect>
    <FilterSelect label="수용 인원" value={props.capacity} disabled={!props.hasCapacity} onChange={(value) => props.onCapacity(Number(value))}>
      {props.hasCapacity ? <><option value="0">전체</option><option value="50">50명 이상</option><option value="100">100명 이상</option><option value="150">150명 이상</option><option value="300">300명 이상</option></> : <option value="0">정보 없음</option>}
    </FilterSelect>
    <button type="button" className={`market-filter-more${props.advancedCount ? " is-active" : ""}`} onClick={props.onOpenAdvanced}>
      <SlidersHorizontal /><span>상세 필터</span>{props.advancedCount > 0 && <b>{props.advancedCount}</b>}
    </button>
  </div></div>;
}
