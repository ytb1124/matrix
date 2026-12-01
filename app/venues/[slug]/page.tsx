import { PublicDataLanguage } from "@/components/public-data-language";
import type { Metadata } from "next";
import { localizedMetadata } from "@/lib/localized-metadata";
/* eslint-disable @next/next/no-html-link-for-pages */
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ExternalLink,
  FileText,
  MapPin,
  Phone,
  Users,
} from "lucide-react";
import { formatWon, type VenueSource } from "@/lib/venues";
import { getVenueBySlug, getVenues } from "@/lib/venue-data";
import { CostCalculator } from "@/components/cost-calculator";
import {
  VenueHeroGallery,
  VenuePhotoSection,
} from "@/components/venue-photo-gallery";
import { SiteBrand, SiteFooter, SiteNav } from "@/components/site-chrome";
import styles from "./page.module.css";
import "./detail-refine.css";
import { formatKst } from "@/lib/date-format";
import { getPublicSupabaseConfig } from "@/lib/venue-data";
import { VenueCorrectionForm } from "@/components/venue-correction-form";
import { FavoriteButton } from "@/components/favorite-button";
import { KoreanAddress } from "@/components/language-provider";
import { ToolkitAccess, ToolkitAction } from "@/components/toolkit-access";

type Props = { params: Promise<{ slug: string }> };
export const dynamic = "force-dynamic";

export async function generateStaticParams() {
  return (await getVenues()).map((venue) => ({ slug: venue.slug }));
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const venue = await getVenueBySlug((await params).slug);
  return localizedMetadata(venue
    ? {
        title: `${venue.name} 대관·기술 정보 | MATRIX`,
        description: `${venue.name}의 대관료, 엔지니어, 오디오콘솔, PA, 백라인 정보를 확인하세요.`,
      }
    : {}, venue);
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  if (value === null || value === undefined || value === "") return null;
  return (
    <div className="detail-field">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function Section({
  title,
  id,
  rows,
}: {
  title: string;
  id?: string;
  rows: Array<{ label: string; value: React.ReactNode }>;
}) {
  const visible = rows.filter(
    (row) => row.value !== null && row.value !== undefined && row.value !== "",
  );
  if (!visible.length) return null;
  return (
    <section id={id} className="detail-section">
      <h2>{title}</h2>
      <dl>
        {visible.map((row) => (
          <Field key={row.label} label={row.label} value={row.value} />
        ))}
      </dl>
    </section>
  );
}

function included(value: boolean | null | undefined) {
  return value === true ? "포함" : value === false ? "미포함" : null;
}
function sourceLabel(source: VenueSource) {
  if (source.verificationStatus === "direct" || source.type === "phone" || source.type === "on_site") {
    return "직접 확인";
  }
  if (source.type === "official") {
    return source.verificationStatus === "official" ? "공연장 공식 자료" : "공연장 공식 채널";
  }
  if (source.type === "mule") return "뮬 대관 게시글";
  return source.verificationStatus === "official" ? "공식 자료 확인" : "온라인 자료";
}

function sourceKey(source: VenueSource) {
  const href = source.url?.trim();
  if (!href) return JSON.stringify([source.type, source.title?.trim(), source.verificationStatus]);
  const url = URL.parse(href);
  if (!url) return href;
  url.pathname = url.pathname.replace(/\/$/, "");
  url.searchParams.sort();
  return url.href;
}

function sourceTitle(source: VenueSource) {
  const url = URL.parse(source.url?.trim() ?? "");
  const title = source.title?.trim();
  if (title?.toLowerCase().endsWith(".pdf") && url?.pathname.toLowerCase().endsWith(".zip")) {
    return "원본 ZIP 자료";
  }
  return title || url?.hostname.replace(/^www\./, "") || sourceLabel(source);
}

function uniqueSources(sources: VenueSource[]) {
  const byKey = new Map<string, VenueSource>();
  for (const source of sources) {
    const key = sourceKey(source);
    const existing = byKey.get(key);
    if (!existing || (source.checkedAt ?? "") > (existing.checkedAt ?? "")) {
      byKey.set(key, { ...source, title: source.title?.trim() || existing?.title || null });
    } else if (!existing.title?.trim() && source.title?.trim()) {
      byKey.set(key, { ...existing, title: source.title.trim() });
    }
  }
  const sorted = [...byKey.entries()]
    .sort(([, a], [, b]) => (b.checkedAt ?? "").localeCompare(a.checkedAt ?? ""))
    .map(([key, source]) => ({ key, source, title: sourceTitle(source) }));
  const counts = new Map<string, number>();
  const seen = new Map<string, number>();
  for (const { title } of sorted) counts.set(title, (counts.get(title) ?? 0) + 1);
  return sorted.map((row) => {
    const number = (seen.get(row.title) ?? 0) + 1;
    seen.set(row.title, number);
    return { ...row, number: (counts.get(row.title) ?? 0) > 1 ? number : null };
  });
}

function SourceItem({ source, title, number }: { source: VenueSource; title: string; number: number | null }) {
  const href = source.url?.trim();
  const label = sourceLabel(source);
  const text = <span><span>{title}</span>{number !== null && ` (${number})`}</span>;
  return (
    <div className="detail-source-item">
      {href ? (
        <a href={href} target="_blank" rel="noreferrer">
          {text}
          <ExternalLink aria-hidden="true" />
        </a>
      ) : (
        text
      )}
      {(title !== label || source.checkedAt) && (
        <small>
          {title !== label && <span>{label}</span>}
          {title !== label && source.checkedAt && " · "}
          {source.checkedAt && <span>{source.checkedAt} 확인</span>}
        </small>
      )}
    </div>
  );
}

export default async function VenueDetail({ params }: Props) {
  const venue = await getVenueBySlug((await params).slug);
  if (!venue) notFound();
  const sources = uniqueSources(venue.sources ?? []);
  const representative = venue.prices.weekdayMin ?? venue.prices.weekendMin;
  const representativeLabel = venue.prices.weekdayMin !== null ? "평일 대관 시작가" : "주말 대관 시작가";
  const venueImages = venue.images ?? [];
  const hasTech = [venue.audio, venue.backline, venue.lighting].some((group) =>
    Object.values(group ?? {}).some(Boolean)
  ) || Boolean(venue.equipmentAttachments?.length);
  const weekdayRate = venue.prices.weekday || (venue.prices.weekdayMin !== null ? `${formatWon(venue.prices.weekdayMin)}부터` : null);
  const weekendRate = venue.prices.weekend || (venue.prices.weekendMin !== null ? `${formatWon(venue.prices.weekendMin)}부터` : null);
  const hasDayRates = Boolean(weekdayRate || weekendRate);
  const updatedAt = formatKst(venue.updatedAt);
  const capacityText =
    venue.seatedCapacity || venue.standingCapacity
      ? [
          venue.seatedCapacity
            ? `좌석 ${venue.seatedCapacity.toLocaleString("ko-KR")}명`
            : null,
          venue.standingCapacity
            ? `스탠딩 ${venue.standingCapacity.toLocaleString("ko-KR")}명`
            : null,
        ]
          .filter(Boolean)
          .join(" · ")
      : venue.capacity
        ? `최대 ${venue.capacity.toLocaleString("ko-KR")}명`
        : "수용 인원 확인 필요";
  const contactNumber = venue.contact.split(/[/,;·\n]/).map((part) => part.trim()).find((part) => /^\+?\d[\d ()-]{6,17}$/.test(part));
  const phoneHref = contactNumber ? `tel:${contactNumber.replace(/[^0-9+]/g, "")}` : null;
  const primaryContactHref = venue.officialUrl || phoneHref;
  const facilities = [
    { label: "주차", value: included(venue.facilities.parking) },
    { label: "대기실", value: included(venue.facilities.waitingRoom) },
    { label: "엘리베이터", value: included(venue.facilities.elevator) },
    { label: "장비 반입", value: included(venue.facilities.easyLoadIn) },
    { label: "접근성", value: included(venue.facilities.accessibility) },
  ];
  return (
    <PublicDataLanguage data={venue}><div className={`matrix-detail-page ${styles.page}`}>
      <header className="detail-topbar">
        <div>
          <SiteBrand />
          <SiteNav active="venues" />
        </div>
      </header>
      <main className="detail-main">
        <a className={styles.back} href="/venues"><ArrowLeft aria-hidden="true" />공연장 목록</a>
        <header className="detail-title-block">
          <p>{venue.type}</p>
          <div className="detail-title-row">
            <div>
              <h1>{venue.name}</h1>
              <div className="detail-title-meta">
                <span>
                  <MapPin />
                  {venue.area}
                  {venue.neighborhood ? ` · ${venue.neighborhood}` : ""}
                </span>
                <span>
                  <Users />
                  {capacityText}
                </span>
                {venue.registrationStatus === "registered" && (
                  <span className="detail-verified">
                    <CheckCircle2 />
                    지자체 등록 공연장
                  </span>
                )}
              </div>
            </div>
            {representative !== null && (
              <div className="detail-title-price">
                <span>{representativeLabel}</span>
                <strong>{formatWon(representative)}부터</strong>
              </div>
            )}
          </div>
        </header>
        <KoreanAddress address={venue.address} />
        <div className="favorite-venue-gallery"><VenueHeroGallery
          images={venueImages}
          venueName={venue.name}
          accent={venue.accent}
        />{venue.id && <FavoriteButton kind="venue" id={venue.id} name={venue.name} />}</div>
        <nav className={styles.index} aria-label="공연장 상세 정보">
          <a href="#rental">대관</a>
          {venue.address && <a href="#space">공간</a>}
          {hasTech && <a href="#equipment">장비</a>}
          <a href="#venue-sources">출처</a>
        </nav>
        <div className="detail-layout">
          <div className="detail-content">
            <Section
              id="rental"
              title="대관 조건"
              rows={[
                { label: "요금 안내", value: hasDayRates ? null : (venue.prices.notes || "기본 요금 확인 필요") },
                { label: "평일 대관료", value: weekdayRate },
                { label: "주말 대관료", value: weekendRate },
                { label: "기본 대관 시간", value: venue.prices.rentalHours },
                {
                  label: "부가세",
                  value:
                    venue.prices.taxIncluded === true
                      ? "포함"
                      : venue.prices.taxIncluded === false
                        ? "별도"
                        : null,
                },
                { label: "추가 조건", value: hasDayRates ? venue.prices.notes : null },
              ]}
            />
            <Section
              id="space"
              title="공간 · 무대"
              rows={[
                { label: "주소", value: venue.address },
                { label: "가까운 역", value: venue.nearestStation },
                {
                  label: "좌석 수용 인원",
                  value:
                    venue.seatedCapacity !== null &&
                    venue.seatedCapacity !== undefined
                      ? `${venue.seatedCapacity.toLocaleString("ko-KR")}명`
                      : null,
                },
                {
                  label: "스탠딩 수용 인원",
                  value:
                    venue.standingCapacity !== null &&
                    venue.standingCapacity !== undefined
                      ? `${venue.standingCapacity.toLocaleString("ko-KR")}명`
                      : null,
                },
                {
                  label: "무대 폭",
                  value: venue.stageWidthM ? `${venue.stageWidthM}m` : null,
                },
                {
                  label: "무대 깊이",
                  value: venue.stageDepthM ? `${venue.stageDepthM}m` : null,
                },
                {
                  label: "무대 높이",
                  value: venue.stageHeightM ? `${venue.stageHeightM}m` : null,
                },
                {
                  label: "층고",
                  value: venue.ceilingHeightM
                    ? `${venue.ceilingHeightM}m`
                    : null,
                },
                { label: "FOH 위치", value: venue.fohPosition },
                { label: "무대 크기 메모", value: venue.stageSize },
              ]}
            />
            {hasTech && <div id="equipment" className={styles.equipment}>
              <Section
                title="음향"
                rows={[
                  { label: "FOH 음향 콘솔", value: venue.audio.console },
                  { label: "메인 PA", value: venue.audio.mainPa },
                  { label: "모니터", value: venue.audio.monitor },
                  { label: "유선 마이크", value: venue.audio.wiredMic },
                  { label: "무선 마이크", value: venue.audio.wirelessMic },
                  { label: "DI 박스", value: venue.audio.diBox },
                ]}
              />
              {venue.equipmentAttachments && venue.equipmentAttachments.length > 0 && (
                <section className="detail-section venue-equipment-materials">
                  <h2>첨부 장비 자료</h2>
                  <div className="venue-equipment-material-list">
                    {venue.equipmentAttachments.map((item) => item.fileType === "pdf" ? (
                      <a className="venue-equipment-document" key={item.id} href={item.fileUrl} target="_blank" rel="noreferrer">
                        <FileText />
                        <span><strong>{item.fileName}</strong><small>PDF · 새 탭에서 열기</small></span>
                        <ExternalLink />
                      </a>
                    ) : (
                      <figure className="venue-equipment-image" key={item.id}>
                        <a href={item.fileUrl} target="_blank" rel="noreferrer">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={item.fileUrl} loading="lazy" alt={`${venue.name} 음향장비 목록 - ${item.fileName}`} />
                        </a>
                        <figcaption><span>이미지 · 새 탭에서 열기</span>{item.fileName}</figcaption>
                      </figure>
                    ))}
                  </div>
                </section>
              )}
              <Section
                title="백라인"
                rows={[
                  { label: "드럼", value: venue.backline.drums },
                  { label: "기타 앰프", value: venue.backline.guitarAmp },
                  { label: "베이스 앰프", value: venue.backline.bassAmp },
                  { label: "건반 / 피아노", value: venue.backline.keyboard },
                  { label: "비고", value: venue.backline.notes },
                ]}
              />
              <Section
                title="조명"
                rows={[
                  { label: "조명기", value: venue.lighting?.fixtures },
                  { label: "무빙 라이트", value: venue.lighting?.movingLights },
                  { label: "팔로우 스폿", value: venue.lighting?.followSpot },
                  { label: "조명 콘솔", value: venue.lighting?.console },
                  { label: "비고", value: venue.lighting?.notes },
                ]}
              />
            </div>}
            <Section
              title="운영 인력"
              rows={[
                {
                  label: "음향 엔지니어 비용",
                  value: included(venue.staff.soundEngineer),
                },
                {
                  label: "하우스 엔지니어",
                  value:
                    venue.staff.houseEngineerAvailable === true
                      ? "이용 가능"
                      : venue.staff.houseEngineerAvailable === false
                        ? "이용 불가"
                        : null,
                },
                {
                  label: "외부 엔지니어 동반",
                  value:
                    venue.staff.externalEngineerAllowed === true
                      ? "가능"
                      : venue.staff.externalEngineerAllowed === false
                        ? "불가"
                        : null,
                },
                {
                  label: "모니터 엔지니어",
                  value: included(venue.staff.monitorEngineer),
                },
                {
                  label: "조명 엔지니어",
                  value: included(venue.staff.lightingOperator),
                },
                {
                  label: "무대 스태프",
                  value: included(venue.staff.stageStaff),
                },
                { label: "기본 포함", value: venue.staff.includedNotes },
                { label: "추가 비용", value: venue.staff.extraFee },
                { label: "비고", value: venue.staff.notes },
              ]}
            />
            <Section title="시설 · 반입" rows={facilities} />
            {venue.editorComment && Object.values(venue.editorComment).some(Boolean) && (
              <section className="detail-section detail-editor-comment">
                <h2>MATRIX 편집 메모</h2>
                <p className="detail-editor-note">MATRIX 편집진이 현장 이용 관점에서 남긴 메모입니다.</p>
                <dl>
                  <Field label="실제 공연 관점" value={venue.editorComment.performance} />
                  <Field label="무대 크기·동선" value={venue.editorComment.stageAndFlow} />
                  <Field label="운영 특이사항" value={venue.editorComment.operations} />
                  <Field label="외부 엔지니어 친화성" value={venue.editorComment.externalEngineer} />
                  <Field label="적합한 공연 형태" value={venue.editorComment.suitableFor} />
                </dl>
              </section>
            )}
            {venue.engineers && venue.engineers.length > 0 && (
              <section className="detail-section">
                <h2>이 공연장에서 작업한 엔지니어</h2>
                <div className="venue-engineer-list">
                  {venue.engineers.map((engineer) => (
                    <a key={engineer.id} href={`/engineers/${encodeURIComponent(engineer.slug)}`}>
                      <strong>{engineer.displayName}</strong>
                      <span>{engineer.roles.join(" · ") || "엔지니어"}</span>
                    </a>
                  ))}
                </div>
              </section>
            )}
          </div>
          <aside className="detail-aside">
            <div className="detail-aside-sticky">
              {(primaryContactHref || venue.contact) && (
                <section className={styles.contact}>
                  <h2>대관 문의</h2>
                  {primaryContactHref && (
                    <a
                      className="detail-primary-contact"
                      href={primaryContactHref}
                      target={venue.officialUrl ? "_blank" : undefined}
                      rel={venue.officialUrl ? "noreferrer" : undefined}
                    >
                      {venue.officialUrl ? "공식 채널 열기" : "전화 문의하기"}
                      {venue.officialUrl ? <ArrowUpRight aria-hidden="true" /> : <Phone aria-hidden="true" />}
                    </a>
                  )}
                  {venue.contact && (
                    <p>
                      <Phone aria-hidden="true" />
                      {venue.officialUrl && phoneHref && contactNumber === venue.contact.trim() ? <a href={phoneHref}>{venue.contact}</a> : venue.contact}
                    </p>
                  )}
                </section>
              )}
              {representative !== null && <CostCalculator venue={venue} />}
              <section className={styles.contact}>
                <h2>이 공연장에서 공연 준비하기</h2>
                <ToolkitAccess><div className={styles.preparationActions}>
                  <ToolkitAction href={`/tools/break-even?venue=${encodeURIComponent(venue.slug)}`} label="공연 손익분기 계산하기">공연 손익분기 계산하기<ArrowRight aria-hidden="true" /></ToolkitAction>
                  <ToolkitAction href={`/tools/rider?venue=${encodeURIComponent(venue.slug)}`} label="테크니컬 라이더 만들기">테크니컬 라이더 만들기<ArrowRight aria-hidden="true" /></ToolkitAction>
                </div></ToolkitAccess>
              </section>
              <section id="venue-sources" className="detail-source">
                <h2>정보 출처</h2>
                {sources.length ? (
                  <>
                    {sources.slice(0, 3).map(({ key, ...item }) => (
                      <SourceItem key={key} {...item} />
                    ))}
                    {sources.length > 3 && (
                      <details className="detail-source-more">
                        <summary><span>출처 더 보기</span> ({sources.length - 3})</summary>
                        {sources.slice(3).map(({ key, ...item }) => (
                          <SourceItem key={key} {...item} />
                        ))}
                      </details>
                    )}
                  </>
                ) : venue.sourceUrl ? (
                  <a href={venue.sourceUrl} target="_blank" rel="noreferrer">
                    조사 출처 보기
                    <ExternalLink />
                  </a>
                ) : (
                  <p>출처 확인 필요</p>
                )}
                {venue.lastCheckedAt && (
                  <p>
                    마지막 확인일 <strong>{venue.lastCheckedAt}</strong>
                  </p>
                )}
                {updatedAt && (
                  <p className="detail-updated">
                    최근 업데이트 <strong>{updatedAt}</strong>
                  </p>
                )}
              </section>
              <VenueCorrectionForm venueId={venue.id} config={getPublicSupabaseConfig()} />
            </div>
          </aside>
        </div>
        <VenuePhotoSection images={venueImages} venueName={venue.name} />
      </main>
      {(primaryContactHref || representative !== null) && (
        <div className="detail-mobile-action">
          <div>
            <span>{representative !== null ? representativeLabel : "대관료"}</span>
            <strong>
              {representative !== null
                ? `${formatWon(representative)}부터`
                : "대관료 문의"}
            </strong>
          </div>
          {primaryContactHref && <a
            href={primaryContactHref}
            target={venue.officialUrl ? "_blank" : undefined}
            rel={venue.officialUrl ? "noreferrer" : undefined}
          >
            대관 문의
          </a>}
        </div>
      )}
      <SiteFooter />
    </div></PublicDataLanguage>
  );
}
