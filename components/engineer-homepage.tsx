/* eslint-disable @next/next/no-html-link-for-pages */
import type { Engineer } from "@/lib/venues";
import { engineerHomepagePath, groupedGear, normalizeCredits, profileLinks, projectCategories } from "@/lib/engineer-profile";
import { formatServicePrice, safeContactLink, safeProfileLink, taxTypes } from "@/lib/engineer-services";
import { EngineerHomepageImage, EngineerHomepageShare, EngineerHomepageWorks, type HomepageWork } from "@/components/engineer-homepage-actions";
import styles from "./engineer-homepage.module.css";

const paragraphs = (text: string | null | undefined) => (text ?? "").split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);

/** Short, readable value for a contact link (e.g. "@handle", "example.com/path"). */
function linkValue(url: string): string {
  if (url.startsWith("mailto:")) return url.slice(7);
  if (url.startsWith("tel:")) return url.slice(4);
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "");
    const path = decodeURI(parsed.pathname).replace(/\/+$/, "");
    if (/(^|\.)instagram\.com$/.test(host) && path.split("/")[1]) return `@${path.split("/")[1]}`;
    const text = `${host}${path}`;
    return text.length > 42 ? `${text.slice(0, 40)}…` : text;
  } catch { return url; }
}

/** Credits → sanitized, client-safe work items (only http(s) links and images survive). */
export function homepageWorks(value: unknown): HomepageWork[] {
  const credits = normalizeCredits(value).filter((item) => item.project.trim() || item.artist.trim());
  const hasFeatured = credits.some((item) => item.featured);
  return credits.map((item, index) => {
    const links = [{ label: "작업 보기", url: item.url }, ...(item.resources ?? [])]
      .map((link) => ({ label: link.label || "자료 보기", url: safeProfileLink(link.url) ?? "" })).filter((link) => link.url);
    const title = item.project || item.artist;
    return {
      title, category: item.category ?? "live", categoryLabel: projectCategories[item.category ?? "live"],
      date: item.date, year: item.date.match(/(?:19|20)\d{2}/)?.[0] ?? "",
      artist: item.artist && item.artist !== title ? item.artist : "", venue: item.venue,
      role: item.role, roleDescription: item.roleDescription ?? "", description: item.description,
      imageUrl: safeProfileLink(item.imageUrl ?? ""), links,
      featured: hasFeatured ? Boolean(item.featured) : index < 3,
    };
  });
}

export function EngineerHomepage({ engineer: e, preview = false }: { engineer: Engineer; preview?: boolean }) {
  const works = homepageWorks(e.credits);

  const links = profileLinks({ links: e.links, contact_url: e.contactUrl, sns_url: e.snsUrl, portfolio_url: e.portfolioUrl })
    .map((link) => ({ ...link, url: safeContactLink(link.url) })).filter((link) => link.url);
  const cv = links.find((link) => /^(cv|resume|이력서)$/i.test(link.kind) && safeProfileLink(link.url!));
  const contactLinks = links.filter((link) => link !== cv);
  const services = (e.services ?? []).filter((service) => service.title.trim());
  const career = e.careerHistory ?? [];
  const certifications = (e.certifications ?? []).filter((item) => item.name.trim());
  const gear = groupedGear(e.equipment ?? []);
  const key = (name: string) => name.trim().replace(/\s+/g, "").toLocaleLowerCase();
  const experiences = (e.venueExperiences ?? []).filter((item) => item.venueName.trim());
  const extraVenues = e.venues.filter((venue) => !experiences.some((experience) => key(experience.venueName) === key(venue.name)));
  const hasSkills = Boolean(e.skills?.length || e.genres?.length || gear.length);
  const hasVenues = Boolean(experiences.length || extraVenues.length);
  const bio = paragraphs(e.bio);
  const photo = safeProfileLink(e.profileImageUrl ?? "");
  const years = e.careerStartYear ? Math.max(0, new Date().getFullYear() - e.careerStartYear) : null;
  const meta = [e.region, years !== null ? `경력 ${years}년` : "", e.careerStartYear ? `${e.careerStartYear}년 시작` : ""].filter(Boolean).join(" · ");
  const [primaryRole, ...otherRoles] = e.roles.length ? e.roles : ["Sound Engineer"];
  const backgroundEmpty = !bio.length && !career.length && !certifications.length && !hasSkills && !hasVenues && !cv;

  return <div className={styles.page} id="homepage-top">
    <a className={styles.skip} href="#homepage-main">본문으로 건너뛰기</a>
    <header className={styles.header}>
      <a className={styles.wordmark} href="#homepage-top">{e.displayName}</a>
      <nav aria-label="개인 홈페이지 메뉴">
        <a href="#about">ABOUT</a>
        {services.length > 0 && <a href="#price">PRICE</a>}
        {works.length > 0 && <a href="#work">WORK</a>}
        {contactLinks.length > 0 && <a href="#contact">CONTACT</a>}
      </nav>
    </header>

    <main id="homepage-main">
      <section className={styles.intro} aria-labelledby="homepage-name">
        <h1 id="homepage-name"><b>{e.displayName}</b><span>{primaryRole}{e.headline && <><br />{e.headline}</>}</span></h1>
        {(meta || otherRoles.length > 0) && <p className={styles.introMeta}>{meta}{meta && otherRoles.length > 0 && <br />}{otherRoles.join(" · ")}</p>}
      </section>

      <section className={`${styles.section} ${styles.about}`} id="about">
        <h2>ABOUT</h2>
        {(photo || bio.length > 0) && <div className={styles.aboutTop}>
          <EngineerHomepageImage className={styles.portrait} src={photo} alt={`${e.displayName} 프로필`} eager><span aria-hidden="true">{e.displayName.slice(0, 1)}</span></EngineerHomepageImage>
          <div className={styles.bio}>{bio.map((text, index) => <p key={index}>{text}</p>)}</div>
        </div>}
        {career.length > 0 && <div className={styles.row}><h3>경력</h3><ul className={styles.timeline}>{career.map((item, index) => <li key={item.id || index}>
          <span className={styles.when}>{[item.start, item.current ? "현재" : item.end].filter(Boolean).join(" – ") || "—"}</span>
          <div><strong>{item.role}</strong>{item.organization && <small>{item.organization}</small>}{item.description && <p>{item.description}</p>}{item.url && safeProfileLink(item.url) && <a href={safeProfileLink(item.url)!} target="_blank" rel="noreferrer">관련 자료 ↗</a>}</div>
        </li>)}</ul></div>}
        {certifications.length > 0 && <div className={styles.row}><h3>자격 · 교육</h3><ul className={styles.timeline}>{certifications.map((item, index) => <li key={index}>
          <span className={styles.when}>{item.date?.slice(0, 4) || "—"}</span><div><strong>{item.name}</strong>{item.issuer && <small>{item.issuer}</small>}</div>
        </li>)}</ul></div>}
        {hasSkills && <div className={styles.row}><h3>기술 · 장비</h3><dl className={styles.gear}>
          {Boolean(e.skills?.length) && <div><dt>기술</dt><dd>{e.skills!.join(", ")}</dd></div>}
          {Boolean(e.genres?.length) && <div><dt>장르</dt><dd>{e.genres!.join(", ")}</dd></div>}
          {gear.map((group) => <div key={group.category}><dt>{group.category}</dt><dd>{group.names.join(", ")}</dd></div>)}
        </dl></div>}
        {hasVenues && <div className={styles.row}><h3>공연장 경험</h3><ul className={styles.timeline}>
          {experiences.map((item, index) => <li key={index}><span className={styles.when}>{item.period || "—"}</span><div><strong>{item.venueName}</strong>{(item.role || item.projectName) && <small>{[item.role, item.projectName].filter(Boolean).join(" · ")}</small>}</div></li>)}
          {extraVenues.map((venue) => <li key={venue.slug}><span className={styles.when}>—</span><div><strong>{venue.name}</strong>{venue.experienceNote && <small>{venue.experienceNote}</small>}</div></li>)}
        </ul></div>}
        {cv && <div className={styles.row}><h3>이력서</h3><a className={styles.textLink} href={cv.url!} target="_blank" rel="noreferrer">{cv.label || "이력서 보기"} ↗</a></div>}
        {backgroundEmpty && <div className={styles.row}><h3>전문 분야</h3><p>{e.roles.join(" · ") || e.displayName}</p></div>}
      </section>

      {services.length > 0 && <section className={styles.section} id="price">
        <h2>PRICE</h2>
        <div className={styles.price}>{services.map((service) => <article className={styles.priceCard} key={service.id}>
          <h3>{service.title}</h3>
          <p className={styles.won}>{formatServicePrice(service)}</p>
          <ul>
            {(service.scope ?? "").split("\n").map((line) => line.trim()).filter(Boolean).map((line, index) => <li key={`s${index}`}>{line}</li>)}
            {service.addons.map((addon) => <li key={addon.id}>{addon.label} {formatServicePrice(addon)}{addon.note && ` · ${addon.note}`}</li>)}
          </ul>
          <small>{taxTypes[service.tax]}</small>
        </article>)}</div>
        <p className={styles.priceNote}>최종 견적은 작업 범위와 일정에 따라 달라질 수 있습니다.{!preview && <> <a href={`/engineers/${encodeURIComponent(e.slug)}`}>업무 · 요금 자세히 보기 ↗</a></>}</p>
      </section>}

      {works.length > 0 && <section className={`${styles.section} ${styles.workSection}`} id="work">
        <h2>WORK</h2>
        <EngineerHomepageWorks works={works} styles={styles} />
      </section>}

      {contactLinks.length > 0 && <section className={styles.section} id="contact">
        <h2>CONTACT</h2>
        <div className={styles.contact}>
          <p className={styles.contactLead}>공연 날짜와 장소,<br />규모를 알려주세요.</p>
          <ul className={styles.contactList}>{contactLinks.map((link, index) => {
            const url = link.url!;
            const label = link.label && link.label !== link.kind ? link.label : linkValue(url);
            const body = <><span className={styles.contactKey}>{link.kind || "Link"}</span><span className={styles.contactValue}>{url.startsWith("tel:") ? `${label === url.slice(4) ? "" : `${label} · `}${url.slice(4)}` : label}</span></>;
            return <li key={index}>{url.startsWith("tel:")
              ? <div>{body}<span aria-hidden="true" /></div>
              : <a href={url} target={url.startsWith("mailto:") ? undefined : "_blank"} rel="noreferrer">{body}<span aria-hidden="true">{url.startsWith("mailto:") ? "→" : "↗"}</span></a>}</li>;
          })}</ul>
        </div>
      </section>}
    </main>

    <footer className={styles.footer}>
      <span>© {new Date().getFullYear()} {e.displayName}</span>
      <div>
        {!preview && e.homepageSlug && <EngineerHomepageShare path={engineerHomepagePath(e.homepageSlug)} />}
        {!preview && <a href={`/engineers/${encodeURIComponent(e.slug)}`}>업무 · 요금 / MATRIX 프로필 ↗</a>}
        <a href="/engineers">Powered by MATRIX</a>
        <a href="#homepage-top">맨 위로 ↑</a>
      </div>
    </footer>
  </div>;
}
