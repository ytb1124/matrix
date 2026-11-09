"use client";

import { PublicImage } from "@/components/public-image";
import { useEffect, useMemo, useState } from "react";
import {
  Check,
  ChevronDown,
  GitCompareArrows,
  List,
  Map,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { formatWon, normalizeVenueCategory, VENUE_CATEGORIES, type Venue } from "@/lib/venues";
import { VenueCover } from "@/components/venue-cover";
import { NaverVenueMap } from "@/components/naver-venue-map";
import { Slider } from "@/components/ui/slider";
import { SiteBrand, SiteFooter, SiteNav } from "@/components/site-chrome";

type ViewMode = "list" | "map";
type DayBasis = "weekday" | "friday" | "saturday" | "sunday";
import { CONSOLE_FILTERS, consoleMatches, parseConsoleFilter, type ConsoleType } from "@/lib/venue-console-filter";

type SortKey = "price" | "capacity" | "updated";

const PRICE_MAX = 3_000_000;
const DAY_LABEL: Record<DayBasis, string> = {
  weekday: "평일",
  friday: "금요일",
  saturday: "토요일",
  sunday: "일요일",
};
const priceFor = (venue: Venue, day: DayBasis) =>
  day === "weekday"
    ? venue.prices.weekdayMin
    : day === "friday"
      ? (venue.prices.fridayMin ?? null)
      : day === "saturday"
        ? (venue.prices.saturdayMin ?? null)
        : (venue.prices.sundayMin ?? null);
const capacityLabel = (venue: Venue) => {
  const values = [
    venue.seatedCapacity
      ? `좌석 ${venue.seatedCapacity.toLocaleString("ko-KR")}명`
      : null,
    venue.standingCapacity
      ? `스탠딩 ${venue.standingCapacity.toLocaleString("ko-KR")}명`
      : null,
  ].filter(Boolean);
  return values.length
    ? values.join(" · ")
    : venue.capacity
      ? `최대 ${venue.capacity.toLocaleString("ko-KR")}명`
      : "수용 인원 확인 필요";
};
const hasBandKit = (venue: Venue) =>
  Boolean(
    venue.backline.drums && venue.backline.guitarAmp && venue.backline.bassAmp,
  );
const hasEngineer = (venue: Venue) =>
  venue.staff.soundEngineer === true ||
  venue.staff.houseEngineerAvailable === true;

function VenueImage({
  venue,
  compact = false,
}: {
  venue: Venue;
  compact?: boolean;
}) {
  const image = venue.images?.[0];
  const [failed, setFailed] = useState(false);
  return image && !failed ? (
    <PublicImage
      sizes={compact ? "160px" : "(max-width: 760px) 100vw, 400px"}
      src={image}
      alt={`${venue.name} 공연장`}
      className={compact ? "venue-image venue-image-compact" : "venue-image"}
      onError={() => setFailed(true)}
    />
  ) : (
    <VenueCover name={venue.name} accent={venue.accent} compact={compact} />
  );
}

function FilterMark({
  emoji,
  children,
}: {
  emoji: string;
  children: React.ReactNode;
}) {
  return (
    <span className="filter-label">
      <span className="filter-mark" aria-hidden="true">
        {emoji}
      </span>
      {children}
    </span>
  );
}

function FilterButton({
  emoji,
  active,
  disabled,
  title,
  onClick,
  children,
}: {
  emoji: string;
  active: boolean;
  disabled?: boolean;
  title?: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      className={`filter-button ${active ? "selected" : ""}`}
      disabled={disabled}
      title={title}
      onClick={onClick}
    >
      <FilterMark emoji={emoji}>{children}</FilterMark>
    </button>
  );
}

function VenueCard({
  venue,
  dayBasis,
  selected,
  onSelect,
}: {
  venue: Venue;
  dayBasis: DayBasis;
  selected: boolean;
  onSelect: () => void;
}) {
  const price = priceFor(venue, dayBasis);
  const highlights = [
    venue.audio.console,
    hasEngineer(venue) ? "엔지니어 상주" : null,
    hasBandKit(venue) ? "밴드 악기" : null,
  ]
    .filter(Boolean)
    .slice(0, 3);
  return (
    <article className={`venue-card ${selected ? "venue-card-selected" : ""}`}>
      <div className="venue-card-media-wrap">
        <a
          href={`/venues/${venue.slug}`}
          className="venue-card-media"
          aria-label={`${venue.name} 상세보기`}
        >
          <VenueImage venue={venue} />
        </a>
        {venue.registrationStatus === "registered" && (
          <span className="venue-registration-badge confirmed">
            ✓ 지자체 등록 공연장
          </span>
        )}
        <button
          onClick={onSelect}
          className={`compare-check ${selected ? "compare-check-active" : ""}`}
          aria-label={selected ? "비교에서 제외" : "비교에 추가"}
        >
          {selected ? <Check /> : <GitCompareArrows />}
        </button>
      </div>
      <div className="venue-card-body">
        <a href={`/venues/${venue.slug}`} className="venue-name">
          {venue.name}
        </a>
        <p className="venue-card-location">
          {venue.area}
          {venue.neighborhood ? ` · ${venue.neighborhood}` : ""}
        </p>
        <p className="venue-card-capacity">{capacityLabel(venue)}</p>
        {highlights.length > 0 && (
          <p className="venue-card-highlights">{highlights.join(" · ")}</p>
        )}
        <div className="venue-card-foot">
          <strong>
            {price === null
              ? `${DAY_LABEL[dayBasis]} 가격 문의`
              : `${formatWon(price)}부터`}
          </strong>
          <span>{DAY_LABEL[dayBasis]} 대관 기준</span>
        </div>
      </div>
    </article>
  );
}

function PriceControl({
  value,
  onChange,
}: {
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="price-control">
      <div className="price-control-head">
        <span>
          <FilterMark emoji="💰">최대 대관료</FilterMark>
        </span>
        <strong>
          {value >= PRICE_MAX ? "300만 원 이상" : formatWon(value)}
        </strong>
      </div>
      <Slider
        min={0}
        max={PRICE_MAX}
        step={100_000}
        value={[value]}
        onValueChange={(next) => onChange(next[0] ?? PRICE_MAX)}
        aria-label="최대 대관료"
      />
      <div className="price-scale">
        <span>0원</span>
        <span>300만 원+</span>
      </div>
      <p>선택한 기준일의 가격이 없으면 제외됩니다.</p>
    </div>
  );
}

function Comparison({
  selected,
  close,
}: {
  selected: Venue[];
  close: () => void;
}) {
  const rows: Array<[string, (venue: Venue) => React.ReactNode]> = [
    ["지역", (v) => v.area],
    ["수용 인원", (v) => capacityLabel(v)],
    ["평일 대관료", (v) => v.prices.weekday ?? "확인 필요"],
    ["음향 엔지니어 상주", (v) => (hasEngineer(v) ? "가능" : "확인 필요")],
    ["밴드 악기 이용 가능", (v) => (hasBandKit(v) ? "가능" : "확인 필요")],
    ["음향 콘솔", (v) => v.audio.console ?? "확인 필요"],
    ["메인 PA", (v) => v.audio.mainPa ?? "확인 필요"],
    ["드럼", (v) => v.backline.drums ?? "확인 필요"],
    ["기타 앰프", (v) => v.backline.guitarAmp ?? "확인 필요"],
    ["베이스 앰프", (v) => v.backline.bassAmp ?? "확인 필요"],
  ];
  return (
    <div
      className="compare-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="공연장 비교"
    >
      <div className="compare-dialog">
        <header>
          <div>
            <span>MATRIX COMPARE</span>
            <h2>공연장 {selected.length}곳 비교</h2>
          </div>
          <button onClick={close} aria-label="비교 닫기">
            <X />
          </button>
        </header>
        <div className="compare-table-wrap">
          <table>
            <thead>
              <tr>
                <th>비교 항목</th>
                {selected.map((v) => (
                  <th key={v.slug}>{v.name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, getValue]) => (
                <tr key={label}>
                  <th>{label}</th>
                  {selected.map((v) => (
                    <td key={v.slug}>{getValue(v)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function VenueExplorer({
  initialVenues,
  naverMapClientId,
  initialFilters = {},
}: {
  initialVenues: Venue[];
  naverMapClientId: string;
  initialFilters?: Record<string, string>;
}) {
  const flag = (key: string) => initialFilters[key] === "true";
  const parsedMaxPrice = Number(initialFilters.maxPrice);
  const hasCapacityData = initialVenues.some(
    (venue) =>
      venue.capacity !== null ||
      venue.seatedCapacity !== null ||
      venue.standingCapacity !== null,
  );
  const hasConsoleData = initialVenues.some((venue) => venue.audio.console);
  const hasEasyLoadInData = initialVenues.some(
    (venue) =>
      venue.facilities.easyLoadIn !== null &&
      venue.facilities.easyLoadIn !== undefined,
  );
  const [view, setView] = useState<ViewMode>(
    initialFilters.view === "map" ? "map" : "list",
  );
  const [query, setQuery] = useState(initialFilters.q ?? "");
  const [area, setArea] = useState(initialFilters.area ?? "전체");
  const [venueType, setVenueType] = useState(
    initialFilters.venueType && initialFilters.venueType !== "전체"
      ? normalizeVenueCategory(initialFilters.venueType)
      : "전체",
  );
  const [dayBasis, setDayBasis] = useState<DayBasis>(
    (["weekday", "friday", "saturday", "sunday"].includes(initialFilters.day)
      ? initialFilters.day
      : "saturday") as DayBasis,
  );
  const [maxPrice, setMaxPrice] = useState(
    initialFilters.maxPrice !== undefined && Number.isFinite(parsedMaxPrice)
      ? Math.max(0, Math.min(parsedMaxPrice, PRICE_MAX))
      : PRICE_MAX,
  );
  const [capacityMin, setCapacityMin] = useState(
    hasCapacityData && Number(initialFilters.capacityMin) > 0
      ? Number(initialFilters.capacityMin)
      : 0,
  );
  const [engineerOn, setEngineerOn] = useState(
    flag("engineer") || flag("engineerIncluded") || flag("houseEngineer"),
  );
  const [bandEquipment, setBandEquipment] = useState(
    flag("bandEquipment") ||
      (flag("drums") && flag("guitarAmp") && flag("bassAmp")),
  );
  const [parking, setParking] = useState(flag("parking"));
  const [easyLoadIn, setEasyLoadIn] = useState(flag("easyLoadIn"));
  const [waitingRoom, setWaitingRoom] = useState(flag("waitingRoom"));
  const [consoleType, setConsoleType] = useState<ConsoleType>(
    parseConsoleFilter(initialFilters.consoleType),
  );
  const [registrationOnly, setRegistrationOnly] = useState(
    flag("registration"),
  );
  const [sort, setSort] = useState<SortKey>(
    (["price", "capacity", "updated"].includes(initialFilters.sort)
      ? initialFilters.sort
      : "updated") as SortKey,
  );
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [mobileFilters, setMobileFilters] = useState(false);
  const areas = useMemo(
    () => [
      "전체",
      ...Array.from(
        new Set(initialVenues.map((venue) => venue.area).filter(Boolean)),
      ).sort((a, b) => a.localeCompare(b, "ko")),
    ],
    [initialVenues],
  );
  const venueTypes = ["전체", ...VENUE_CATEGORIES];

  useEffect(() => {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (area !== "전체") params.set("area", area);
    if (venueType !== "전체") params.set("venueType", venueType);
    if (dayBasis !== "saturday") params.set("day", dayBasis);
    if (maxPrice < PRICE_MAX) params.set("maxPrice", String(maxPrice));
    if (hasCapacityData && capacityMin > 0)
      params.set("capacityMin", String(capacityMin));
    if (engineerOn) params.set("engineer", "true");
    if (bandEquipment) params.set("bandEquipment", "true");
    if (parking) params.set("parking", "true");
    if (easyLoadIn) params.set("easyLoadIn", "true");
    if (waitingRoom) params.set("waitingRoom", "true");
    if (consoleType) params.set("consoleType", consoleType);
    if (registrationOnly) params.set("registration", "true");
    if (sort !== "updated") params.set("sort", sort);
    if (view !== "list") params.set("view", view);
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${params.size ? `?${params}` : ""}`,
    );
  }, [
    query,
    area,
    venueType,
    dayBasis,
    maxPrice,
    capacityMin,
    hasCapacityData,
    engineerOn,
    bandEquipment,
    parking,
    easyLoadIn,
    waitingRoom,
    consoleType,
    registrationOnly,
    sort,
    view,
  ]);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const list = initialVenues.filter((venue) => {
      const price = priceFor(venue, dayBasis);
      const searchable = [
        venue.name,
        venue.area,
        venue.neighborhood,
        venue.address,
        venue.nearestStation,
        venue.type,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      const maxCapacity = Math.max(
        venue.capacity ?? 0,
        venue.seatedCapacity ?? 0,
        venue.standingCapacity ?? 0,
      );
      return (
        (!normalized || searchable.includes(normalized)) &&
        (area === "전체" || venue.area === area) &&
        (venueType === "전체" || venue.type === venueType) &&
        (!hasCapacityData || capacityMin === 0 || maxCapacity >= capacityMin) &&
        (!engineerOn || hasEngineer(venue)) &&
        (!bandEquipment || hasBandKit(venue)) &&
        (!parking || venue.facilities.parking === true) &&
        (!easyLoadIn || venue.facilities.easyLoadIn === true) &&
        (!waitingRoom || venue.facilities.waitingRoom === true) &&
        (!consoleType || consoleMatches(venue.audio.console, consoleType)) &&
        (!registrationOnly || venue.registrationStatus === "registered") &&
        (maxPrice >= PRICE_MAX || (price !== null && price <= maxPrice))
      );
    });
    return [...list].sort((a, b) =>
      sort === "price"
        ? (priceFor(a, dayBasis) ?? Infinity) -
          (priceFor(b, dayBasis) ?? Infinity)
        : sort === "capacity"
          ? Math.max(
              b.capacity ?? 0,
              b.seatedCapacity ?? 0,
              b.standingCapacity ?? 0,
            ) -
            Math.max(
              a.capacity ?? 0,
              a.seatedCapacity ?? 0,
              a.standingCapacity ?? 0,
            )
          : (b.updatedAt ?? "").localeCompare(a.updatedAt ?? "") || a.name.localeCompare(b.name),
    );
  }, [
    initialVenues,
    query,
    area,
    venueType,
    dayBasis,
    maxPrice,
    capacityMin,
    hasCapacityData,
    engineerOn,
    bandEquipment,
    parking,
    easyLoadIn,
    waitingRoom,
    consoleType,
    registrationOnly,
    sort,
  ]);

  const selected = selectedSlugs
    .map((slug) => initialVenues.find((venue) => venue.slug === slug))
    .filter(Boolean) as Venue[];
  const activeCount =
    Number(Boolean(query)) +
    Number(area !== "전체") +
    Number(venueType !== "전체") +
    Number(maxPrice < PRICE_MAX) +
    Number(hasCapacityData && capacityMin > 0) +
    Number(engineerOn) +
    Number(bandEquipment) +
    Number(parking) +
    Number(easyLoadIn) +
    Number(waitingRoom) +
    Number(Boolean(consoleType)) +
    Number(registrationOnly);
  const reset = () => {
    setQuery("");
    setArea("전체");
    setVenueType("전체");
    setDayBasis("saturday");
    setMaxPrice(PRICE_MAX);
    setCapacityMin(0);
    setEngineerOn(false);
    setBandEquipment(false);
    setParking(false);
    setEasyLoadIn(false);
    setWaitingRoom(false);
    setConsoleType("");
    setRegistrationOnly(false);
    setSort("updated");
  };
  const toggleSelected = (slug: string) =>
    setSelectedSlugs((current) =>
      current.includes(slug)
        ? current.filter((item) => item !== slug)
        : current.length < 4
          ? [...current, slug]
          : current,
    );
  const dayOptions = (
    <>
      <option value="weekday">평일(월–목)</option>
      <option value="friday">금요일</option>
      <option value="saturday">토요일</option>
      <option value="sunday">일요일</option>
    </>
  );
  const areaSelect = (
    <label className="filter-select">
      <FilterMark emoji="📍">지역</FilterMark>
      <select value={area} onChange={(event) => setArea(event.target.value)}>
        {areas.map((item) => (
          <option key={item}>{item}</option>
        ))}
      </select>
      <ChevronDown />
    </label>
  );
  const typeSelect = (
    <label className="filter-select">
      <FilterMark emoji="🎤">공연장 유형</FilterMark>
      <select
        value={venueType}
        onChange={(event) => setVenueType(event.target.value)}
      >
        {venueTypes.map((item) => (
          <option key={item}>{item}</option>
        ))}
      </select>
      <ChevronDown />
    </label>
  );
  const daySelect = (
    <label className="filter-select">
      <FilterMark emoji="💰">가격 기준</FilterMark>
      <select
        value={dayBasis}
        onChange={(event) => setDayBasis(event.target.value as DayBasis)}
      >
        {dayOptions}
      </select>
      <ChevronDown />
    </label>
  );
  const capacitySelect = (
    <label
      className="filter-select"
      title={hasCapacityData ? undefined : "등록된 수용 인원 정보가 없습니다."}
    >
      <FilterMark emoji="👥">수용 인원</FilterMark>
      <select
        value={capacityMin}
        disabled={!hasCapacityData}
        onChange={(event) => setCapacityMin(Number(event.target.value))}
      >
        {hasCapacityData ? (
          <>
            <option value="0">전체</option>
            <option value="50">50명 이상</option>
            <option value="100">100명 이상</option>
            <option value="150">150명 이상</option>
            <option value="300">300명 이상</option>
          </>
        ) : (
          <option value="0">정보 없음</option>
        )}
      </select>
      <ChevronDown />
    </label>
  );
  const consoleSelect = (
    <label className="filter-select" title="FOH 음향 콘솔 모델 기준">
      <FilterMark emoji="🎛️">음향 콘솔</FilterMark>
      <select
        value={consoleType}
        disabled={!hasConsoleData}
        onChange={(event) => setConsoleType(event.target.value as ConsoleType)}
      >
        <option value="">전체 모델</option>
        {CONSOLE_FILTERS.map(([value, label]) => (
          <option key={value} value={value}>{label}</option>
        ))}
      </select>
      <ChevronDown />
    </label>
  );
  const advancedCount =
    Number(maxPrice < PRICE_MAX) +
    Number(engineerOn) +
    Number(bandEquipment) +
    Number(parking) +
    Number(easyLoadIn) +
    Number(waitingRoom) +
    Number(Boolean(consoleType)) +
    Number(registrationOnly);

  return (
    <div className="matrix-page">
      <header className="matrix-header">
        <div className="matrix-header-inner">
          <SiteBrand />
          <label className="matrix-search">
            <span className="sr-only">공연장 검색</span>
            <Search />
            <input
              aria-label="공연장 검색"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="공연장명, 지역, 역 또는 주소 검색"
            />
          </label>
          <SiteNav active="venues" />
        </div>
      </header>

      <div className="matrix-filter-bar">
        <div className="matrix-filter-inner">
          <div className="primary-filters">
            {areaSelect}
            {typeSelect}
            {daySelect}
            {capacitySelect}
          </div>
          <button
            className={`all-filter-button ${advancedCount ? "selected" : ""}`}
            onClick={() => setMobileFilters(true)}
          >
            <SlidersHorizontal />
            상세 필터{advancedCount > 0 && <b>{advancedCount}</b>}
          </button>
          {activeCount > 0 && (
            <button className="filter-reset" onClick={reset}>
              전체 초기화
            </button>
          )}
          <div className="view-switch">
            <button
              className={view === "list" ? "active" : ""}
              onClick={() => setView("list")}
            >
              <List />
              목록+지도
            </button>
            <button
              className={view === "map" ? "active" : ""}
              onClick={() => setView("map")}
            >
              <Map />
              지도 크게
            </button>
          </div>
        </div>
      </div>

      <main className="matrix-main">
        <div className="result-head">
          <div>
            <p>VENUE DIRECTORY</p>
            <h1>
              공연장 <strong>{filtered.length}</strong>곳
            </h1>
            <span>대관 조건과 기술 정보를 한 화면에서 비교하세요.</span>
          </div>
          <label className="sort-control">
            정렬
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as SortKey)}
            >
              <option value="updated">최근 업데이트순</option>
              <option value="price">가격 낮은순</option>
              <option value="capacity">수용 인원 많은순</option>
            </select>
            <ChevronDown />
          </label>
        </div>
        {filtered.length === 0 ? (
          <div className="matrix-empty">
            <Search />
            <h2>조건에 맞는 공연장이 없습니다.</h2>
            <p>필터를 줄이거나 검색어를 바꿔보세요.</p>
            <button onClick={reset}>필터 초기화</button>
          </div>
        ) : view === "list" ? (
          <div className="search-results-layout">
            <div className="venue-grid">
              {filtered.map((venue) => (
                <VenueCard
                  key={venue.slug}
                  venue={venue}
                  dayBasis={dayBasis}
                  selected={selectedSlugs.includes(venue.slug)}
                  onSelect={() => toggleSelected(venue.slug)}
                />
              ))}
            </div>
            <aside className="results-map" aria-label="공연장 위치 지도">
              <NaverVenueMap venues={filtered} clientId={naverMapClientId} />
            </aside>
          </div>
        ) : (
          <div className="map-split">
            <div className="map-list">
              {filtered.map((venue) => {
                const price = priceFor(venue, dayBasis);
                return (
                  <div className="map-list-item" key={venue.slug}>
                    <a href={`/venues/${venue.slug}`}>
                      <VenueImage venue={venue} compact />
                    </a>
                    <div>
                      <p>{venue.area}</p>
                      <a href={`/venues/${venue.slug}`}>{venue.name}</a>
                      <span>
                        {price === null
                          ? "가격 문의"
                          : `${formatWon(price)}부터`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
            <NaverVenueMap venues={filtered} clientId={naverMapClientId} />
          </div>
        )}
      </main>

      <SiteFooter />
      {selected.length > 0 && (
        <div className="compare-bar">
          <div>
            <strong>{selected.length}곳 선택</strong>
            <span>2~4곳을 선택해 비교하세요</span>
          </div>
          <div>
            <button onClick={() => setSelectedSlugs([])}>초기화</button>
            <button
              disabled={selected.length < 2}
              onClick={() => setCompareOpen(true)}
            >
              비교하기
            </button>
          </div>
        </div>
      )}
      {compareOpen && (
        <Comparison selected={selected} close={() => setCompareOpen(false)} />
      )}
      {mobileFilters && (
        <div
          className="mobile-sheet-backdrop filter-dialog-backdrop"
          onMouseDown={(event) =>
            event.target === event.currentTarget && setMobileFilters(false)
          }
        >
          <div
            className="mobile-sheet filter-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="공연장 상세 필터"
          >
            <header>
              <div>
                <span>FILTERS</span>
                <h2>상세 필터</h2>
              </div>
              <button
                onClick={() => setMobileFilters(false)}
                aria-label="필터 닫기"
              >
                <X />
              </button>
            </header>
            <section className="filter-dialog-section">
              <h3>기본 조건</h3>
              <div className="filter-dialog-grid">
                {areaSelect}
                {typeSelect}
                {daySelect}
                {capacitySelect}
              </div>
            </section>
            <section className="filter-dialog-section">
              <h3>대관료</h3>
              <PriceControl value={maxPrice} onChange={setMaxPrice} />
            </section>
            <section className="filter-dialog-section">
              <h3>음향·공연 조건</h3>
              <div className="filter-dialog-grid">
                <FilterButton
                  emoji="🎚️"
                  active={engineerOn}
                  onClick={() => setEngineerOn(!engineerOn)}
                >
                  음향 엔지니어 상주
                </FilterButton>
                <FilterButton
                  emoji="🥁"
                  active={bandEquipment}
                  onClick={() => setBandEquipment(!bandEquipment)}
                >
                  밴드 악기 이용 가능
                </FilterButton>
                {consoleSelect}
                <FilterButton
                  emoji="✅"
                  active={registrationOnly}
                  onClick={() => setRegistrationOnly(!registrationOnly)}
                >
                  지자체 등록 공연장
                </FilterButton>
              </div>
            </section>
            <section className="filter-dialog-section">
              <h3>시설·접근</h3>
              <div className="filter-dialog-grid">
                <FilterButton
                  emoji="🚗"
                  active={parking}
                  onClick={() => setParking(!parking)}
                >
                  주차 가능
                </FilterButton>
                <FilterButton
                  emoji="🚚"
                  active={easyLoadIn}
                  disabled={!hasEasyLoadInData}
                  title={
                    hasEasyLoadInData
                      ? "장비 차량이 공연장까지 진입할 수 있는지"
                      : "등록된 정보 없음"
                  }
                  onClick={() => setEasyLoadIn(!easyLoadIn)}
                >
                  장비 차량 진입 가능
                </FilterButton>
                <FilterButton
                  emoji="🛋️"
                  active={waitingRoom}
                  onClick={() => setWaitingRoom(!waitingRoom)}
                >
                  대기실 있음
                </FilterButton>
              </div>
            </section>
            <div className="mobile-sheet-actions">
              <button onClick={reset}>초기화</button>
              <button onClick={() => setMobileFilters(false)}>
                {filtered.length}곳 보기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
