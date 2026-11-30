"use client";

import type { VenueSummary } from "@/lib/venue-data";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Map, Search, X } from "lucide-react";
import { CollectionViewToggle, type CollectionLayout } from "@/components/collection-view-toggle";
import { createBrowserPreference } from "@/lib/browser-preference";
import { MarketplaceComparison } from "@/components/marketplace/comparison";
import { MarketplaceFilterBar } from "@/components/marketplace/filter-bar";
import {
  MARKETPLACE_DAY_LABEL,
  MarketplaceVenueCard,
  marketplaceHasBandKit,
  marketplaceHasEngineer,
  marketplacePrice,
  type MarketplaceDay,
} from "@/components/marketplace/venue-card";
import { NaverVenueMap } from "@/components/naver-venue-map";
import { Slider } from "@/components/ui/slider";
import { SiteFooter } from "@/components/site-chrome";
import { MarketplaceHeader } from "@/components/marketplace/header";
import { formatWon, normalizeVenueCategory, VENUE_CATEGORIES } from "@/lib/venues";
import { useLanguage } from "@/components/language-provider";
import { translateText } from "@/lib/i18n";
import { comparisonSearchParams, readComparisonSelection } from "@/lib/venue-comparison";
import "./comparison.css";

import { CONSOLE_FILTERS, consoleMatches, parseConsoleFilter, type ConsoleType } from "@/lib/venue-console-filter";

type SortKey = "price" | "capacity" | "updated";
type ViewMode = "split" | "list" | "map";
const mapViewPreference = createBrowserPreference<ViewMode>("matrix:venue-map-view", "split", ["split", "list", "map"]);
const PRICE_MAX = 3_000_000;
const PAGE_SIZE = 21;

function Toggle({
  active,
  disabled,
  icon,
  children,
  onClick,
}: {
  active: boolean;
  disabled?: boolean;
  icon: string;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`market-option${active ? " is-active" : ""}`}
      disabled={disabled}
      onClick={onClick}
    >
      <span aria-hidden="true">{icon}</span>
      {children}
    </button>
  );
}

export function MarketplaceSearchPage({
  initialVenues,
  naverMapClientId,
  initialFilters = {},
}: {
  initialVenues: VenueSummary[];
  naverMapClientId: string;
  initialFilters?: Record<string, string>;
}) {
  const { locale, dictionary } = useLanguage();
  const flag = (key: string) => initialFilters[key] === "true";
  const parsedMaxPrice = Number(initialFilters.maxPrice);
  const hasCapacity = initialVenues.some(
    (venue) =>
      venue.capacity !== null ||
      venue.seatedCapacity !== null ||
      venue.standingCapacity !== null,
  );
  const hasConsole = initialVenues.some((venue) => venue.audio.console);
  const hasEasyLoadIn = initialVenues.some(
    (venue) =>
      venue.facilities.easyLoadIn !== null &&
      venue.facilities.easyLoadIn !== undefined,
  );
  const [query, setQuery] = useState(initialFilters.q ?? "");
  const [searchInput, setSearchInput] = useState(query);
  const [isComposing, setIsComposing] = useState(false);
  useEffect(() => {
    if (isComposing || searchInput === query) return;
    const timeout = window.setTimeout(() => setQuery(searchInput), 150);
    return () => window.clearTimeout(timeout);
  }, [isComposing, query, searchInput]);
  const [area, setArea] = useState(initialFilters.area ?? "전체");
  const [venueType, setVenueType] = useState(
    initialFilters.venueType && initialFilters.venueType !== "전체"
      ? normalizeVenueCategory(initialFilters.venueType)
      : "전체",
  );
  const [day, setDay] = useState<MarketplaceDay>(
    (["weekday", "friday", "saturday", "sunday"].includes(initialFilters.day)
      ? initialFilters.day
      : "saturday") as MarketplaceDay,
  );
  const [maxPrice, setMaxPrice] = useState(
    initialFilters.maxPrice !== undefined && Number.isFinite(parsedMaxPrice)
      ? Math.max(0, Math.min(parsedMaxPrice, PRICE_MAX))
      : PRICE_MAX,
  );
  const [capacity, setCapacity] = useState(
    hasCapacity && Number(initialFilters.capacityMin) > 0
      ? Number(initialFilters.capacityMin)
      : 0,
  );
  const [engineer, setEngineer] = useState(
    flag("engineer") || flag("engineerIncluded") || flag("houseEngineer"),
  );
  const [bandKit, setBandKit] = useState(
    flag("bandEquipment") ||
      (flag("drums") && flag("guitarAmp") && flag("bassAmp")),
  );
  const [parking, setParking] = useState(flag("parking"));
  const [easyLoadIn, setEasyLoadIn] = useState(flag("easyLoadIn"));
  const [waitingRoom, setWaitingRoom] = useState(flag("waitingRoom"));
  const [consoleType, setConsoleType] = useState<ConsoleType>(
    parseConsoleFilter(initialFilters.consoleType),
  );
  const [registration, setRegistration] = useState(flag("registration"));
  const [sort, setSort] = useState<SortKey>(
    (["price", "capacity", "updated"].includes(initialFilters.sort)
      ? initialFilters.sort
      : "updated") as SortKey,
  );
  const [viewParam, setViewParam] = useState<ViewMode | undefined>(
    initialFilters.view === "map" || initialFilters.view === "list" ? initialFilters.view : undefined,
  );
  const savedView = useSyncExternalStore(mapViewPreference.subscribe, mapViewPreference.getSnapshot, mapViewPreference.getServerSnapshot);
  const view = viewParam ?? savedView;
  const mapCollapsed = view === "list";
  const mapFocused = view === "map";
  const [layoutParam, setLayoutParam] = useState<CollectionLayout | undefined>(
    initialFilters.layout === "list" || initialFilters.layout === "grid" ? initialFilters.layout : undefined,
  );
  const [filterOpen, setFilterOpen] = useState(false);
  const [selectedSlugs, setSelectedSlugs] = useState(() => readComparisonSelection(initialFilters.compare, initialVenues.map(venue => venue.slug)));
  const [compareOpen, setCompareOpen] = useState(initialFilters.comparison === "true" && selectedSlugs.length >= 2);

  useEffect(() => {
    if (!filterOpen && !compareOpen) return;
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement as HTMLElement | null;
    document.body.style.overflow = 'hidden';
    const panel = document.querySelector<HTMLElement>('.market-filter-panel, .market-compare-dialog');
    panel?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setFilterOpen(false); setCompareOpen(false); }
      if (event.key !== 'Tab' || !panel) return;
      const controls = [...panel.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), a[href], [tabindex="0"]')].filter((element) => element.getClientRects().length);
      const first = controls[0], last = controls.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', handleKey);
    return () => { document.body.style.overflow = previousOverflow; document.removeEventListener('keydown', handleKey); if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true }); };
  }, [filterOpen, compareOpen]);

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

  const searchIndex = useMemo(() => initialVenues.map((venue) => ({
    venue,
    searchable: [
        venue.name,
        venue.area,
        venue.neighborhood,
        venue.address,
        venue.nearestStation,
        venue.type,
      ]
        .filter(Boolean)
        .flatMap(value => [value, translateText(String(value), locale, dictionary)])
        .join(" ")
        .toLowerCase(),
  })), [initialVenues, locale, dictionary]);

  const venues = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = searchIndex.filter(({ venue, searchable }) => {
      const price = marketplacePrice(venue, day);
      const venueCapacity = Math.max(
        venue.capacity ?? 0,
        venue.seatedCapacity ?? 0,
        venue.standingCapacity ?? 0,
      );
      return (
        (!needle || searchable.includes(needle)) &&
        (area === "전체" || venue.area === area) &&
        (venueType === "전체" || venue.type === venueType) &&
        (!hasCapacity || capacity === 0 || venueCapacity >= capacity) &&
        (!engineer || marketplaceHasEngineer(venue)) &&
        (!bandKit || marketplaceHasBandKit(venue)) &&
        (!parking || venue.facilities.parking === true) &&
        (!easyLoadIn || venue.facilities.easyLoadIn === true) &&
        (!waitingRoom || venue.facilities.waitingRoom === true) &&
        (!consoleType || consoleMatches(venue.audio.console, consoleType)) &&
        (!registration || venue.registrationStatus === "registered") &&
        (maxPrice >= PRICE_MAX || (price !== null && price <= maxPrice))
      );
    }).map(({ venue }) => venue);
    return filtered.sort((a, b) =>
      sort === "price"
        ? (marketplacePrice(a, day) ?? Infinity) -
          (marketplacePrice(b, day) ?? Infinity)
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
    searchIndex,
    query,
    area,
    venueType,
    day,
    maxPrice,
    hasCapacity,
    capacity,
    engineer,
    bandKit,
    parking,
    easyLoadIn,
    waitingRoom,
    consoleType,
    registration,
    sort,
  ]);

  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (area !== "전체") params.set("area", area);
  if (venueType !== "전체") params.set("venueType", venueType);
  if (day !== "saturday") params.set("day", day);
  if (maxPrice < PRICE_MAX) params.set("maxPrice", String(maxPrice));
  if (hasCapacity && capacity > 0)
    params.set("capacityMin", String(capacity));
  if (engineer) params.set("engineer", "true");
  if (bandKit) params.set("bandEquipment", "true");
  if (parking) params.set("parking", "true");
  if (easyLoadIn) params.set("easyLoadIn", "true");
  if (waitingRoom) params.set("waitingRoom", "true");
  if (consoleType) params.set("consoleType", consoleType);
  if (registration) params.set("registration", "true");
  if (sort !== "updated") params.set("sort", sort);

  const filterKey = params.toString();
  const [pagination, setPagination] = useState(() => {
    const requestedPage = Number(initialFilters.page);
    return { filterKey, page: Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1 };
  });
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  const pageCount = Math.max(1, Math.ceil(venues.length / PAGE_SIZE));
  const page = pagination.filterKey === filterKey ? Math.min(pagination.page, pageCount) : 1;
  if (pagination.filterKey !== filterKey || pagination.page !== page) {
    setPagination({ filterKey, page });
  }
  const pageVenues = venues.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => {
    const params = comparisonSearchParams(filterKey, selectedSlugs, compareOpen);
    if (viewParam) params.set("view", viewParam);
    if (layoutParam) params.set("layout", layoutParam);
    if (page > 1) params.set("page", String(page));
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${params.size ? `?${params}` : ""}`,
    );
  }, [filterKey, page, viewParam, layoutParam, selectedSlugs, compareOpen]);

  function setView(nextView: ViewMode) {
    mapViewPreference.set(nextView);
    setViewParam(undefined);
  }

  function goToPage(nextPage: number) {
    setPagination({ filterKey, page: nextPage });
    resultsHeading.current?.focus({ preventScroll: true });
    resultsHeading.current?.scrollIntoView({ block: "start" });
  }

  const selected = selectedSlugs
    .map((slug) => initialVenues.find((venue) => venue.slug === slug))
    .filter(Boolean) as VenueSummary[];
  const advancedCount =
    Number(maxPrice < PRICE_MAX) +
    Number(engineer) +
    Number(bandKit) +
    Number(parking) +
    Number(easyLoadIn) +
    Number(waitingRoom) +
    Number(Boolean(consoleType)) +
    Number(registration);
  const activeCount =
    Number(Boolean(query)) +
    Number(area !== "전체") +
    Number(venueType !== "전체") +
    Number(day !== "saturday") +
    Number(hasCapacity && capacity > 0) +
    advancedCount;
  const reset = () => {
    setPagination({ filterKey, page: 1 });
    setQuery("");
    setSearchInput("");
    setArea("전체");
    setVenueType("전체");
    setDay("saturday");
    setMaxPrice(PRICE_MAX);
    setCapacity(0);
    setEngineer(false);
    setBandKit(false);
    setParking(false);
    setEasyLoadIn(false);
    setWaitingRoom(false);
    setConsoleType("");
    setRegistration(false);
    setSort("updated");
  };
  const toggleCompare = (slug: string) =>
    setSelectedSlugs((current) =>
      current.includes(slug)
        ? current.filter((item) => item !== slug)
        : current.length < 4
          ? [...current, slug]
          : current,
    );

  return (
    <div className="market-page">
      <MarketplaceHeader active="venues">
          <label className="market-search">
            <Search />
            <input
              aria-label="공연장 검색"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              onCompositionStart={() => setIsComposing(true)}
              onCompositionEnd={(event) => {
                setSearchInput(event.currentTarget.value);
                setIsComposing(false);
              }}
              placeholder="공연장 이름, 지역 또는 역"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  setQuery("");
                }}
                aria-label="검색어 지우기"
              >
                <X />
              </button>
            )}
          </label>
      </MarketplaceHeader>

      <section className="market-filter-bar" aria-label="공연장 필터">
        <div className="market-venue-filter-row">
          <MarketplaceFilterBar
            area={area}
            areas={areas}
            venueType={venueType}
            venueTypes={venueTypes}
            day={day}
            capacity={capacity}
            hasCapacity={hasCapacity}
            advancedCount={advancedCount}
            onArea={setArea}
            onVenueType={setVenueType}
            onDay={setDay}
            onCapacity={setCapacity}
            onOpenAdvanced={() => setFilterOpen(true)}
          />
          <button type="button" className="market-filter-more market-map-toggle" aria-controls="venue-map" aria-expanded={!mapCollapsed} onClick={() => setView(mapCollapsed ? "split" : "list")}>
            <Map aria-hidden="true" />
            {mapCollapsed ? "지도 펼치기" : "지도 접기"}
          </button>
          <button type="button" className="market-filter-more market-map-toggle market-mobile-map-toggle" aria-controls="venue-map" aria-expanded={mapFocused} onClick={() => setView(mapFocused ? "list" : "map")}>
            <Map aria-hidden="true" />
            {mapFocused ? "지도 접기" : "지도 펼치기"}
          </button>
        </div>
      </section>

      <main className={`market-results${mapFocused ? " map-focus" : ""}${mapCollapsed ? " map-collapsed" : ""}`}>
        <section className="market-list-pane" data-collection>
          <div className="market-results-heading">
            <div>
              <div>
                
                <h1 ref={resultsHeading} tabIndex={-1}>
                  {area === "전체" ? "서울 공연장" : `${area} 공연장`}{" "}
                  <span>{venues.length}곳</span>
                </h1>
                <p className="market-results-note">{`${MARKETPLACE_DAY_LABEL[day]} 대관료 기준`}</p>
              </div>
              {activeCount > 0 && (
                <button type="button" onClick={reset}>
                  필터 초기화
                </button>
              )}
            </div>
            <div className="market-result-actions">
              <label>
                <span>정렬</span>
                <select aria-label="공연장 정렬" value={sort} onChange={(event) => setSort(event.target.value as SortKey)}>
                  <option value="updated">최근 수정순</option>
                  <option value="price">대관료 낮은 순</option>
                  <option value="capacity">수용 인원 많은 순</option>
                </select>
                <ChevronDown aria-hidden="true" />
              </label>
              <CollectionViewToggle layout={layoutParam} onChange={() => setLayoutParam(undefined)} />
            </div>
          </div>
          <nav className="market-condition-presets" aria-label="공연장 조건 바로 찾기">
            {/* Full navigation reinitializes the search form from the preset's server-provided query parameters. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a className="market-filter-more" aria-current={filterKey === "capacityMin=100" ? "page" : undefined} href="/venues?capacityMin=100">100명 이상 수용</a>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a className="market-filter-more" aria-current={filterKey === "maxPrice=500000&sort=price" ? "page" : undefined} href="/venues?day=saturday&maxPrice=500000&sort=price">토요일 50만 원 이하</a>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a className="market-filter-more" aria-current={filterKey === "bandEquipment=true" ? "page" : undefined} href="/venues?bandEquipment=true">드럼·기타·베이스 앰프 구비</a>
          </nav>
          {venues.length === 0 ? (
            <div className="market-empty">
              <h2>조건에 맞는 공연장이 없습니다</h2>
              <p>지역이나 상세 조건을 변경해 다시 찾아보세요.</p>
              <button type="button" onClick={reset}>
                전체 공연장 보기
              </button>
            </div>
          ) : (
            <>
              <div className="market-card-grid">
                {pageVenues.map((venue) => (
                  <MarketplaceVenueCard
                    key={venue.slug}
                    venue={venue}
                    day={day}
                    selected={selectedSlugs.includes(venue.slug)}
                    onCompare={() => toggleCompare(venue.slug)}
                  />
                ))}
              </div>
              {pageCount > 1 && (
                <nav className="market-pagination" aria-label="공연장 목록 페이지">
                  <button type="button" disabled={page === 1} onClick={() => goToPage(page - 1)}>
                    <ChevronLeft aria-hidden="true" />
                    이전
                  </button>
                  <span aria-live="polite">{page} / {pageCount}</span>
                  <button className="market-pagination-next" type="button" disabled={page === pageCount} onClick={() => goToPage(page + 1)}>
                    다음
                    <ChevronRight aria-hidden="true" />
                  </button>
                </nav>
              )}
            </>
          )}
        </section>
        <aside id="venue-map" className="market-map-pane" aria-label="공연장 위치 지도" hidden={mapCollapsed}>
          {!mapCollapsed && <NaverVenueMap key={view} venues={venues} clientId={naverMapClientId} />}
        </aside>
      </main>

      <SiteFooter />

      {selected.length > 0 && (
        <div className="market-compare-dock">
          <div>
            <strong>{selected.length}곳 선택</strong>
            <span>최대 4곳까지 비교할 수 있어요</span>
          </div>
          <div>
            <button type="button" onClick={() => setSelectedSlugs([])}>
              초기화
            </button>
            <button
              type="button"
              disabled={selected.length < 2}
              onClick={() => setCompareOpen(true)}
            >
              선택한 공연장 비교
            </button>
          </div>
        </div>
      )}
      {compareOpen && (
        <MarketplaceComparison
          venues={selected}
          day={day}
          sharePath={`/venues?${comparisonSearchParams(filterKey, selectedSlugs, true)}`}
          onClose={() => setCompareOpen(false)}
        />
      )}

      {filterOpen && (
        <div
          className="market-filter-backdrop"
          onMouseDown={(event) =>
            event.target === event.currentTarget && setFilterOpen(false)
          }
        >
          <section
            className="market-filter-panel"
            role="dialog"
            aria-modal="true"
            aria-label="상세 필터"
          >
            <header>
              <div>
                <h2>상세 필터</h2>
              </div>
              <button
                type="button"
                onClick={() => setFilterOpen(false)}
                aria-label="필터 닫기"
              >
                <X />
              </button>
            </header>
            <div className="market-filter-section">
              <h3>대관료</h3>
              <div className="market-price-heading">
                <span>{MARKETPLACE_DAY_LABEL[day]} 최대 금액</span>
                <strong>
                  {maxPrice >= PRICE_MAX
                    ? "300만 원 이상"
                    : formatWon(maxPrice)}
                </strong>
              </div>
              <Slider
                min={0}
                max={PRICE_MAX}
                step={100_000}
                value={[maxPrice]}
                onValueChange={(value) => setMaxPrice(value[0] ?? PRICE_MAX)}
                aria-label="최대 대관료"
              />
              <div className="market-price-scale">
                <span>0원</span>
                <span>300만 원+</span>
              </div>
            </div>
            <div className="market-filter-section">
              <h3>공연 환경</h3>
              <div className="market-option-grid">
                <Toggle
                  icon="🎚️"
                  active={engineer}
                  onClick={() => setEngineer(!engineer)}
                >
                  음향 엔지니어 상주
                </Toggle>
                <Toggle
                  icon="🥁"
                  active={bandKit}
                  onClick={() => setBandKit(!bandKit)}
                >
                  밴드 악기 이용 가능
                </Toggle>
                <label className="market-option market-option-select">
                  <span aria-hidden="true">🎛️</span>
                  <b>음향 콘솔</b>
                  <select
                    aria-label="음향 콘솔"
                    value={consoleType}
                    disabled={!hasConsole}
                    onChange={(event) =>
                      setConsoleType(event.target.value as ConsoleType)
                    }
                  >
                    <option value="">전체 모델</option>
                    {CONSOLE_FILTERS.map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                </label>
                <Toggle
                  icon="✓"
                  active={registration}
                  onClick={() => setRegistration(!registration)}
                >
                  지자체 등록 공연장
                </Toggle>
              </div>
            </div>
            <div className="market-filter-section">
              <h3>시설과 접근</h3>
              <div className="market-option-grid">
                <Toggle
                  icon="🚗"
                  active={parking}
                  onClick={() => setParking(!parking)}
                >
                  주차 가능
                </Toggle>
                <Toggle
                  icon="🚚"
                  active={easyLoadIn}
                  disabled={!hasEasyLoadIn}
                  onClick={() => setEasyLoadIn(!easyLoadIn)}
                >
                  장비 차량 진입 가능
                </Toggle>
                <Toggle
                  icon="◻"
                  active={waitingRoom}
                  onClick={() => setWaitingRoom(!waitingRoom)}
                >
                  대기실 있음
                </Toggle>
              </div>
            </div>
            <footer>
              <button type="button" onClick={reset}>
                전체 초기화
              </button>
              <button type="button" onClick={() => setFilterOpen(false)}>
                {venues.length}곳 결과 보기
              </button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}
