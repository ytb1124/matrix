/* eslint-disable @next/next/no-img-element, @next/next/no-html-link-for-pages */
import { ArrowUpRight, Link2, Mail, MessageCircle, Phone } from "lucide-react";
import type { Engineer } from "@/lib/venues";
import { engineerHomepagePath, groupedGear, profileLinks } from "@/lib/engineer-profile";
import { careerTypes, formatServicePrice, safeContactLink, safeKakaoChatLink, safeProfileLink } from "@/lib/engineer-services";
import { EngineerServiceCards } from "@/components/engineer-service-cards";
import { formatKst } from "@/lib/date-format";
import { FavoriteButton } from "@/components/favorite-button";

const venueKey = (value: string) => value.normalize("NFKC").replace(/\s+/g, "").toLocaleLowerCase();
function Chips({ values }: { values: string[] }) { return <div className="ep-chips">{[...new Set(values)].map((value) => <span key={value}>{value}</span>)}</div>; }
export function EngineerPublicProfile({ engineer: e, year }: { engineer: Engineer; year: number }) {
  const gear = groupedGear(e.equipment ?? []);
  const career = e.careerHistory ?? [];
  const certifications = (e.certifications ?? []).filter((item) => item.name.trim());
  const services = e.services ?? [];
  const years = e.careerStartYear ? Math.max(0, year - e.careerStartYear) : null;
  const venuesByName = new Map(e.venues.map((venue) => [venueKey(venue.name), venue]));
  const experiences = (e.venueExperiences ?? []).filter((item) => item.venueName.trim());
  const names = new Set(experiences.map((item) => venueKey(item.venueName)));
  const unmatched = e.venues.filter((venue) => !names.has(venueKey(venue.name)));
  const links = profileLinks({ links: e.links, contact_url: e.contactUrl, sns_url: e.snsUrl, portfolio_url: e.portfolioUrl }).filter((link) => safeContactLink(link.url));
  const directContact = safeContactLink(e.contactUrl ?? "");
  const publicLinks = directContact && !links.some((link) => safeContactLink(link.url) === directContact)
    ? [{ kind: "Contact", label: "연락처", url: directContact }, ...links] : links;
  const kakaoChat = publicLinks.map((link) => safeKakaoChatLink(link.url)).find(Boolean);
  const credits = (e.credits ?? []).filter((credit) => (credit.artist ?? "").trim() || (credit.project ?? "").trim());
  const featured = [...credits.filter((item) => item.featured), ...credits.filter((item) => !item.featured)];
  const featuredCredits = featured.slice(0,4);
  const remainingCredits = featured.slice(4);
  const hasSkills = Boolean(e.genres?.length || e.skills?.length || gear.length);
  const creditCard = (credit: (typeof credits)[number], index: number) => <article key={`${credit.project}-${index}`} className="ew-work"><div className="ew-work-label">{credit.role || "참여 작업"}{credit.featured && <span>대표 작업</span>}</div><h3>{credit.project || credit.artist}</h3>{credit.artist && credit.artist !== credit.project && <strong>{credit.artist}</strong>}<p>{[credit.venue,credit.date].filter(Boolean).join(" · ")}</p>{credit.description && <p className="ew-description">{credit.description}</p>}{credit.url && safeProfileLink(credit.url) && <a href={safeProfileLink(credit.url)!} target="_blank" rel="noreferrer">작업 보기 ↗</a>}</article>;
  const primaryContact = kakaoChat ?? (publicLinks[0] ? safeContactLink(publicLinks[0].url) : null);
  const primaryIsWeb = Boolean(primaryContact && !/^(?:tel|mailto):/.test(primaryContact));
  const amounts = services.map((service) => service.priceType !== "quote" ? service.amount : null).filter((amount): amount is number => amount != null);
  const lowest = amounts.length ? Math.min(...amounts) : null;
  return <main className="engineer-detail-main ew-profile">
    <div className="ew-toolbar"><a href="/engineers">← 엔지니어 목록</a>{e.ownerManaged && <a href={`/engineers/me?profile=${encodeURIComponent(e.slug)}`}>내 프로필 수정</a>}</div>
    <div className="ew-layout"><div className="ew-content">
    <section className="ew-hero">
      <div className="ew-photo">{e.profileImageUrl ? <img src={e.profileImageUrl} alt={`${e.displayName} 프로필`} /> : <span>{e.displayName.slice(0,1)}</span>}<FavoriteButton kind="engineer" id={e.id} name={e.displayName} /></div>
      <div className="ew-identity">
        <h1>{e.displayName}</h1>
        <p className="ew-role">{e.roles.join(" · ") || "Sound Engineer"}</p>
        {e.headline && <p className="ew-headline">{e.headline}</p>}
        <div className="ew-meta">{e.region && <span>{e.region}</span>}{years !== null && <span>경력 {years}년 · {e.careerStartYear}년 시작</span>}</div>
        {e.homepageSlug && (
          <a className="ew-homepage-link" href={engineerHomepagePath(e.homepageSlug)}>
            개인 페이지로 보기
          </a>
        )}
      </div>
    </section>
    <nav className="ew-section-nav" aria-label="프로필 섹션">{services.length > 0 && <a href="#services">업무 · 요금</a>}{e.bio && <a href="#about">소개</a>}{credits.length > 0 && <a href="#works">대표 작업</a>}{career.length > 0 && <a href="#career">경력</a>}{certifications.length > 0 && <a href="#certifications">자격증</a>}{hasSkills && <a href="#skills">기술 · 장비</a>}{Boolean(experiences.length || unmatched.length) && <a href="#venues">공연장 경험</a>}</nav>
      {services.length > 0 ? <section className="ew-section" id="services"><header><h2>라이브 업무 · 요금</h2><span>KRW</span></header><EngineerServiceCards services={services}/><p className="ew-rate-note">최종 견적은 작업 범위와 일정에 따라 달라질 수 있습니다.</p></section> : <div className="ew-unlisted">공개된 업무 요금이 없습니다.</div>}
      {e.bio && <section className="ew-section" id="about"><header><h2>소개</h2></header><p className="ew-bio">{e.bio}</p></section>}
      {featuredCredits.length > 0 && <section className="ew-section" id="works"><header><h2>대표 작업 · 참여 이력</h2><span>{credits.length}개 작업</span></header><div className="ew-work-grid">{featuredCredits.map(creditCard)}</div>{remainingCredits.length > 0 && <details className="ew-more"><summary>참여 이력 {remainingCredits.length}개 더 보기</summary><div className="ew-work-grid">{remainingCredits.map(creditCard)}</div></details>}</section>}
      {career.length > 0 && <section className="ew-section" id="career"><header><h2>경력 · 소속</h2></header><ol className="ew-timeline">{career.map((item) => <li key={item.id}><div><h3>{item.role}</h3><strong>{[item.organization,careerTypes[item.type]].filter(Boolean).join(" · ")}</strong><small>{[item.start,item.current?"현재":item.end].filter(Boolean).join(" — ")}</small></div>{item.description && <p>{item.description}</p>}{item.url && safeProfileLink(item.url) && <a href={safeProfileLink(item.url)!} target="_blank" rel="noreferrer">관련 경력 ↗</a>}</li>)}</ol></section>}
      {certifications.length > 0 && <section className="ew-section" id="certifications"><header><h2>자격증</h2><span>{certifications.length}개 자격증</span></header><div className="ew-certifications">{certifications.map((item, index) => <article key={index}><h3>{item.name}</h3>{item.issuer && <p>{item.issuer}</p>}{item.date && <small>취득일 <time dateTime={item.date}>{item.date.replaceAll("-", ".")}</time></small>}</article>)}</div></section>}
      {hasSkills && <section className="ew-section" id="skills"><header><h2>전문 분야 · 기술 · 장비</h2></header><div className="ew-skills">{Boolean(e.genres?.length) && <div><h3>주요 장르</h3><Chips values={e.genres!}/></div>}{Boolean(e.skills?.length) && <div><h3>주요 기술</h3><Chips values={e.skills!}/></div>}{gear.map((group)=><div key={group.category}><h3>{group.category}</h3><Chips values={group.names}/></div>)}</div></section>}
      {Boolean(experiences.length || unmatched.length) && <section className="ew-section" id="venues"><header><h2>공연장 경험</h2><span>본인 등록 이력</span></header><div className="ew-venue-list">{experiences.map((experience,index)=>{const linked=venuesByName.get(venueKey(experience.venueName));return <article key={`${experience.venueName}-${index}`}><h3>{linked?<a href={`/venues/${encodeURIComponent(linked.slug)}`}>{experience.venueName} ↗</a>:experience.venueName}</h3><p>{[experience.role,experience.period,experience.projectName].filter(Boolean).join(" · ") || linked?.experienceNote}</p></article>;})}{unmatched.map((venue)=><article key={venue.slug}><h3><a href={`/venues/${encodeURIComponent(venue.slug)}`}>{venue.name} ↗</a></h3>{venue.experienceNote && <p>{venue.experienceNote}</p>}</article>)}</div></section>}
    </div>
      <aside className="ew-contact">
        <section className="ew-panel-rates" aria-labelledby="ew-panel-rates">
          <h2 id="ew-panel-rates">업무 · 요금</h2>
          {services.length > 0 ? <ul>{services.map((service) => <li key={service.id}><a href="#services"><span>{service.title}</span><strong>{formatServicePrice(service)}</strong></a></li>)}</ul> : <p className="ew-contact-help">공개된 업무 요금이 없습니다.</p>}
        </section>
        <h2 className="ew-contact-title">연락처</h2>
        {publicLinks.length > 0 && (
          <ul className="ew-contact-links">
            {publicLinks.map((link) => {
              const href = safeContactLink(link.url)!;
              const phone = href.startsWith("tel:");
              const email = href.startsWith("mailto:");
              const direct = phone || email;
              const chat = Boolean(safeKakaoChatLink(href));
              const Icon = phone ? Phone : email ? Mail : chat ? MessageCircle : Link2;
              const detail = direct ? href.slice(href.indexOf(":") + 1) : new URL(href).hostname.replace(/^www\./i, "");
              const label = link.label?.trim() || (phone ? "전화번호" : email ? "이메일" : chat ? "카카오톡 오픈채팅" : link.kind?.trim() || detail);
              return (
                <li key={link.url}>
                  <a href={href} target={direct ? undefined : "_blank"} rel={direct ? undefined : "noreferrer"}>
                    <Icon className="ew-contact-icon" size={16} aria-hidden="true" />
                    <span className="ew-contact-link-copy">
                      <strong>{label}</strong>
                      {label !== detail && <small>{detail}</small>}
                    </span>
                    {!direct && <ArrowUpRight className="ew-contact-arrow" size={15} aria-hidden="true" />}
                  </a>
                </li>
              );
            })}
          </ul>
        )}
        {!publicLinks.length && <p className="ew-contact-help">공개된 연락처가 없습니다.</p>}
        <p className="ew-contact-note">업무·요금·경력은 엔지니어가 등록한 정보입니다.</p>
        {e.updatedAt && <small>최근 업데이트 {formatKst(e.updatedAt)}</small>}
      </aside>
    </div>
    {primaryContact && <div className="ew-mobile-bar"><div><span>시작 요금</span><strong>{lowest !== null ? `${lowest.toLocaleString("ko-KR")}원부터` : "별도 협의"}</strong></div><a href={primaryContact} target={primaryIsWeb ? "_blank" : undefined} rel={primaryIsWeb ? "noreferrer" : undefined}>문의하기</a></div>}
  </main>;
}
