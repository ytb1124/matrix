/* eslint-disable @next/next/no-img-element, @next/next/no-html-link-for-pages */
"use client";

import { useMemo, useState } from "react";
import { useLanguage } from "@/components/language-provider";
import { translateText } from "@/lib/i18n";
import { ArrowRight, ChevronDown, Search, X } from "lucide-react";
import { SiteBrand, SiteFooter, SiteNav } from "@/components/site-chrome";
import { CollectionViewToggle } from "@/components/collection-view-toggle";
import type { EngineerDirectoryEntry } from "@/lib/engineer-directory-entry";
import { FavoriteButton } from "@/components/favorite-button";
import { serviceCategories, liveServiceCategories, eventTypes, formatServicePrice } from "@/lib/engineer-services";
import { directoryServiceLabels, directoryEventLabels, directoryRoleLabel, directoryRoleOptions, directoryGenreLabels, directoryGenreOptions, directoryCertificationLabel, directoryTextOptions, normalizeFilterText as normalize } from "@/lib/engineer-directory-filters";

export function EngineerCard({ engineer, year, roleFilter = '', serviceFilter = '', eventFilter = '' }: { engineer: EngineerDirectoryEntry; year: number; roleFilter?: string; serviceFilter?: string; eventFilter?: string }) {
  const { t } = useLanguage();
  const [failedImage, setFailedImage] = useState(false);
  const href = `/engineers/${encodeURIComponent(engineer.slug)}`;
  const primaryRole = engineer.roles.find((value) => roleFilter && normalize(directoryRoleLabel(value)) === roleFilter)
    || engineer.roles.find((value) => value.trim()) || "Sound Engineer";
  const career = engineer.careerStartYear ? Math.max(0, year - engineer.careerStartYear) : null;
  const service = engineer.services?.find((item) => (!serviceFilter || item.category === serviceFilter) && (!eventFilter || item.eventTypes.some((event) => event === eventFilter)));
  const serviceLabel = service && (service.category === "other" ? service.title : directoryServiceLabels[service.category]);

  return (
    <article className="market-venue-card ed-card">
      <div className="market-card-photo ed-photo">
        <a href={href} aria-label={`${engineer.displayName} 프로필 보기`}>
          {engineer.profileImageUrl && !failedImage
            ? <img src={engineer.profileImageUrl} alt="" loading="lazy" onError={() => setFailedImage(true)} />
            : <span className="ed-photo-fallback" aria-hidden="true">{t(engineer.displayName).slice(0, 1)}</span>}
        </a>
        <FavoriteButton kind="engineer" id={engineer.id} name={engineer.displayName} />
      </div>
      <div className="market-card-copy ed-copy">
        <div className="market-card-title-row">
          <a href={href}>{engineer.displayName}</a>
        </div>
        <p className="ed-role">{primaryRole}</p>
        {(engineer.region || career !== null) && (
          <p className="ed-meta">
            {engineer.region && <span>{engineer.region}</span>}
            {engineer.region && career !== null && <span aria-hidden="true">·</span>}
            {career !== null && <span>경력 {career}년</span>}
          </p>
        )}
        {engineer.headline?.trim() && <p className="ed-headline">{engineer.headline}</p>}
        <div className="ed-card-footer">
          {service && <div className="ed-service-price"><span>{serviceLabel}</span><strong>{formatServicePrice(service)}</strong></div>}
          <a className="ed-profile-link" href={href}>{service ? "업무 · 요금 보기" : "프로필 보기"} <ArrowRight aria-hidden="true" /></a>
        </div>
      </div>
    </article>
  );
}

export function EngineerDirectory({ engineers, unavailable, year }: { engineers: EngineerDirectoryEntry[]; unavailable: boolean; year: number }) {
  const { locale, dictionary } = useLanguage();
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("");
  const [minimumCareer, setMinimumCareer] = useState(0);
  const [genre, setGenre] = useState("");
  const [certification, setCertification] = useState("");
  const [sort, setSort] = useState("name");
  const [serviceFilter, setServiceFilter] = useState("");
  const [eventFilter, setEventFilter] = useState("");
  const services = useMemo(() => Object.entries(directoryServiceLabels).filter(([key]) =>
    Object.hasOwn(liveServiceCategories, key) || engineers.some((engineer) => engineer.services?.some((service) => service.category === key))), [engineers]);
  const roles = useMemo(() => directoryRoleOptions(engineers.flatMap((engineer) => engineer.roles)), [engineers]);
  const genres = useMemo(() => directoryGenreOptions(engineers.flatMap((engineer) => engineer.genres ?? [])), [engineers]);
  const certifications = useMemo(() => directoryTextOptions(
    engineers.flatMap((engineer) => (engineer.certifications ?? []).map((item) => item.name)),
    directoryCertificationLabel,
  ), [engineers]);
  const results = useMemo(() => {
    const terms = query.trim().split(/\s+/).map(normalize).filter(Boolean);
    return engineers.filter((engineer) => {
      const genreLabels = directoryGenreLabels(engineer.genres ?? []);
      const text = normalize([
        engineer.displayName, engineer.region, engineer.headline, ...engineer.roles,
        ...engineer.roles.map(directoryRoleLabel),
        ...(engineer.skills ?? []), ...(engineer.genres ?? []), ...genreLabels,
        ...(engineer.equipment ?? []).map((item) => item.name),
        ...(engineer.credits ?? []).flatMap((item) => [item.artist, item.project]),
        ...engineer.venues.map((item) => item.name),
        ...(engineer.venueExperiences ?? []).map((item) => item.venueName),
        ...(engineer.services ?? []).flatMap((item) => [item.title, serviceCategories[item.category], ...item.eventTypes.map((event) => eventTypes[event])]),
        ...(engineer.services ?? []).flatMap((item) => [directoryServiceLabels[item.category], ...item.eventTypes.map((event) => directoryEventLabels[event])]),
        ...(engineer.careerHistory ?? []).flatMap((item) => [item.role, item.organization]),
        ...(engineer.certifications ?? []).flatMap((item) => [item.name, directoryCertificationLabel(item.name), item.issuer]),
      ].filter(Boolean).flatMap(value => [value, translateText(String(value), locale, dictionary)]).join(" "));
      const matchesCareer = !minimumCareer || (engineer.careerStartYear != null && Math.max(0, year - engineer.careerStartYear) >= minimumCareer);
      const matchesCertification = !certification || engineer.certifications?.some((item) => normalize(directoryCertificationLabel(item.name)) === certification);
      const matchesService = (!serviceFilter && !eventFilter) || engineer.services?.some((item) => (!serviceFilter || item.category === serviceFilter) && (!eventFilter || item.eventTypes.some((event) => event === eventFilter)));
      const matchesGenre = !genre || genreLabels.some((label) => normalize(label) === genre);
      return matchesService && matchesCertification && (!role || engineer.roles.some((value) => normalize(directoryRoleLabel(value)) === role)) && matchesCareer && matchesGenre && terms.every((term) => text.includes(term));
    }).sort((a, b) => sort === "career"
      ? (a.careerStartYear ?? Infinity) - (b.careerStartYear ?? Infinity) || a.displayName.localeCompare(b.displayName, "ko")
      : a.displayName.localeCompare(b.displayName, "ko"));
  }, [engineers, query, role, minimumCareer, genre, certification, sort, year, serviceFilter, eventFilter, locale, dictionary]);
  const filtered = Boolean(query || role || minimumCareer || genre || certification || serviceFilter || eventFilter);
  const reset = () => { setQuery(""); setRole(""); setMinimumCareer(0); setGenre(""); setCertification(""); setServiceFilter(""); setEventFilter(""); };

  return (
    <div className="market-page engineer-directory-page">
      <header className="market-header">
        <div className="market-header-inner">
          <SiteBrand />
          <label className="market-search">
            <Search aria-hidden="true" />
            <input aria-label="엔지니어 검색" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="이름, 지역, 기술, 자격증 또는 참여 이력" />
            {query && <button type="button" aria-label="검색어 지우기" onClick={() => setQuery("")}><X aria-hidden="true" /></button>}
          </label>
          <SiteNav active="engineers" />
        </div>
      </header>
      <section className="market-filter-bar" aria-label="엔지니어 필터">
        <div className="market-filter-scroll"><div className="market-filter-controls ed-filter-controls">
          <label className="market-filter-control"><b>서비스</b><select aria-label="서비스" value={serviceFilter} onChange={(event) => setServiceFilter(event.target.value)}><option value="">전체</option>{services.map(([key,label]) => <option value={key} key={key}>{label}</option>)}</select><ChevronDown aria-hidden="true" /></label>
          <label className="market-filter-control"><b>공연 유형</b><select aria-label="공연 유형" value={eventFilter} onChange={(event) => setEventFilter(event.target.value)}><option value="">전체</option>{Object.entries(directoryEventLabels).map(([key,label]) => <option value={key} key={key}>{label}</option>)}</select><ChevronDown aria-hidden="true" /></label>
          <label className="market-filter-control">
            <b>역할</b>
            <select aria-label="역할" value={role} onChange={(event) => setRole(event.target.value)}><option value="">전체</option>{roles.map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select><ChevronDown aria-hidden="true" />
          </label>
          <label className="market-filter-control">
            <b>경력</b>
            <select aria-label="경력" value={minimumCareer} onChange={(event) => setMinimumCareer(Number(event.target.value))}><option value="0">전체</option><option value="3">3년 이상</option><option value="5">5년 이상</option><option value="10">10년 이상</option></select><ChevronDown aria-hidden="true" />
          </label>
          <label className="market-filter-control">
            <b>장르</b>
            <select aria-label="장르" value={genre} onChange={(event) => setGenre(event.target.value)}><option value="">전체</option>{genres.map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select><ChevronDown aria-hidden="true" />
          </label>
          <label className="market-filter-control">
            <b>자격증</b>
            <select aria-label="자격증 (본인 입력)" value={certification} onChange={(event) => setCertification(event.target.value)}><option value="">전체</option>{certifications.map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select><ChevronDown aria-hidden="true" />
          </label>
        </div></div>
      </section>
      <main className="ed-main" data-collection>
        <div className="market-results-heading">
          <div><div><h1>{locale === "en" ? "Engineers" : "엔지니어"}{!unavailable && <> <span>{locale === "en" ? results.length : `${results.length}명`}</span></>}</h1></div>{filtered && <button type="button" onClick={reset}>필터 초기화</button>}</div>
          <div className="ed-list-actions">
            <a className="ed-register" href="/engineers/me">프로필 등록 <ArrowRight aria-hidden="true" /></a>
            <div className="market-result-actions">
              <label><span>정렬</span><select aria-label="엔지니어 정렬" value={sort} onChange={(event) => setSort(event.target.value)}><option value="name">이름순</option><option value="career">경력순</option></select><ChevronDown aria-hidden="true" /></label>
              <CollectionViewToggle />
            </div>
          </div>
        </div>
        {!unavailable && <p className="sr-only" role="status" aria-live="polite">{filtered ? "검색 결과" : "전체 엔지니어"} {results.length}명</p>}
        {certification && <p className="ed-filter-note">프로필에 본인이 등록한 자격·교육 정보를 기준으로 표시합니다.</p>}
        {unavailable ? <div className="market-empty" role="status">
          <h2>{locale === "en" ? "The engineer directory is temporarily unavailable." : "지금은 엔지니어 목록을 불러올 수 없습니다."}</h2>
        </div> : results.length ? <div className="market-card-grid ed-grid">{results.map((engineer) => <EngineerCard key={engineer.id} engineer={engineer} year={year} roleFilter={role} serviceFilter={serviceFilter} eventFilter={eventFilter} />)}</div> : <div className="market-empty">
          <h2>{engineers.length ? "조건에 맞는 엔지니어가 없습니다." : "공개된 엔지니어가 아직 없습니다."}</h2>
          <p>{engineers.length ? "검색어를 바꾸거나 필터를 해제해 보세요." : "등록 요청 후 승인된 프로필이 여기에 표시됩니다."}</p>
          {engineers.length ? <button type="button" onClick={reset}>전체 엔지니어 보기</button> : <a href="/engineers/me">엔지니어 등록 요청</a>}
        </div>}
      </main>
      <SiteFooter />
    </div>
  );
}
