/* eslint-disable @next/next/no-html-link-for-pages */
import type { Engineer } from "@/lib/venues";
import { engineerHomepagePath, groupedGear, normalizeCredits, profileLinks, projectCategories, type EngineerCredit } from "@/lib/engineer-profile";
import { safeContactLink, safeProfileLink } from "@/lib/engineer-services";
import { EngineerHomepageImage, EngineerHomepageShare } from "@/components/engineer-homepage-actions";
import styles from "./engineer-homepage.module.css";

function Project({ project }: { project: EngineerCredit }) {
  const imageUrl = safeProfileLink(project.imageUrl ?? "");
  const resources = [{ label: "작업 보기", url: project.url }, ...(project.resources ?? [])]
    .map((link) => ({ ...link, url: safeProfileLink(link.url) })).filter((link) => link.url);
  const media = <EngineerHomepageImage className={styles.projectImage} src={imageUrl} alt={project.project || project.artist}>
    <div className={styles.imagePlaceholder}><span>{projectCategories[project.category ?? "live"]}</span><strong>{project.project || project.artist}</strong></div>
  </EngineerHomepageImage>;
  return <article className={styles.project}>
    {imageUrl && (resources[0] ? <a href={resources[0].url!} target="_blank" rel="noreferrer" aria-label={`${project.project || project.artist} 작업 보기`}>{media}</a> : media)}
    <div className={styles.projectMeta}><span>{projectCategories[project.category ?? "live"]}</span>{project.date && <span>{project.date}</span>}</div>
    <h3>{project.project || project.artist}</h3>
    {(project.artist || project.venue) && <p className={styles.projectContext}>{[project.artist !== project.project && project.artist, project.venue].filter(Boolean).join(" · ")}</p>}
    {project.description && <p className={styles.prose}>{project.description}</p>}
    {(project.role || project.roleDescription) && <div className={styles.projectRole}><h4>My role <span>담당 역할</span></h4>{project.role && <p>{project.role}</p>}{project.roleDescription && <p className={styles.prose}>{project.roleDescription}</p>}</div>}
    {resources.length > 0 && <ul className={styles.resourceLinks}>{resources.map((link, index) => <li key={index}><a href={link.url!} target="_blank" rel="noreferrer">{link.label || "자료 보기"} ↗</a></li>)}</ul>}
  </article>;
}

export function EngineerHomepage({ engineer: e, preview = false }: { engineer: Engineer; preview?: boolean }) {
  const projects = normalizeCredits(e.credits).filter((project) => project.project.trim() || project.artist.trim());
  const selected = projects.some((project) => project.featured) ? projects.filter((project) => project.featured) : projects.slice(0, 3);
  const remaining = projects.filter((project) => !selected.includes(project));
  const workGroups = Object.entries(projectCategories).map(([key, label]) => ({ key, label, items: remaining.filter((project) => project.category === key) })).filter((group) => group.items.length);
  const links = profileLinks({ links: e.links, contact_url: e.contactUrl, sns_url: e.snsUrl, portfolio_url: e.portfolioUrl })
    .map((link) => ({ ...link, url: safeContactLink(link.url) })).filter((link) => link.url);
  const cv = links.find((link) => /^(cv|resume|이력서)$/i.test(link.kind) && safeProfileLink(link.url!));
  const contactLinks = links.filter((link) => link !== cv);
  const career = e.careerHistory ?? [];
  const certifications = (e.certifications ?? []).filter((item) => item.name.trim());
  const gear = groupedGear(e.equipment ?? []);
  const hasSkills = Boolean(e.skills?.length || e.genres?.length || gear.length);
  const key = (name: string) => name.trim().replace(/\s+/g, "").toLocaleLowerCase();
  const experiences = (e.venueExperiences ?? []).filter((item) => item.venueName.trim());
  const extraVenues = e.venues.filter((venue) => !experiences.some((experience) => key(experience.venueName) === key(venue.name)));
  const hasVenues = Boolean(experiences.length || extraVenues.length);
  const linkList = (compact = false) => <ul className={compact ? styles.heroLinks : styles.contactLinks}>{(compact ? links : contactLinks).map((link, index) => <li key={index}>{link.url!.startsWith("tel:") ? <span>{link.label || "전화번호"} · {link.url!.slice(4)}</span> : <a href={link.url!} target={link.url!.startsWith("mailto:") ? undefined : "_blank"} rel="noreferrer">{link.label || link.kind || "링크"}{!compact && link.url!.startsWith("mailto:") ? ` · ${link.url!.slice(7)}` : ""} ↗</a>}</li>)}</ul>;
  return <div className={styles.page} id="homepage-top">
    <a className={styles.skip} href="#homepage-main">본문으로 건너뛰기</a>
    <div className={styles.shell}>
      <header className={styles.header}><a className={styles.wordmark} href="#homepage-top">{e.displayName}</a><nav aria-label="개인 홈페이지 메뉴">
        {selected.length > 0 && <a href="#selected-work">Projects</a>}{workGroups.map((group) => <a key={group.key} href={`#work-${group.key}`}>{group.label}</a>)}<a href="#about">About</a>{contactLinks.length > 0 && <a href="#contact">Contact</a>}{cv && <a href={cv.url!} target="_blank" rel="noreferrer">CV ↗</a>}
      </nav></header>
      <main id="homepage-main">
        <section className={styles.hero} aria-labelledby="homepage-name"><div><p className={styles.eyebrow}>{e.region || "ENGINEER / PORTFOLIO"}</p><h1 id="homepage-name">{e.displayName}<span> / {e.roles.join(" · ") || "Sound Engineer"}</span></h1>{e.headline && <p className={styles.headline}>{e.headline}</p>}{e.bio && <p className={`${styles.prose} ${styles.introduction}`}>{e.bio}</p>}{links.length > 0 && linkList(true)}</div>
          <EngineerHomepageImage className={styles.portrait} src={safeProfileLink(e.profileImageUrl ?? "")} alt={`${e.displayName} 프로필`} eager><span aria-hidden="true">{e.displayName.slice(0, 1)}</span></EngineerHomepageImage>
        </section>
        {selected.length > 0 && <section className={styles.section} id="selected-work"><header className={styles.sectionHead}><div><p className={styles.eyebrow}>SELECTED WORK</p><h2>Featured projects <span>대표 작업</span></h2></div><span className={styles.count}>{selected.length} projects</span></header><div className={styles.projects}>{selected.map((project, index) => <Project project={project} key={index} />)}</div></section>}
        {workGroups.map((group) => <section className={styles.section} id={`work-${group.key}`} key={group.key}><header className={styles.sectionHead}><div><p className={styles.eyebrow}>PROJECT ARCHIVE</p><h2>{group.label}</h2></div><span className={styles.count}>{group.items.length} projects</span></header><div className={styles.projects}>{group.items.map((project, index) => <Project project={project} key={index} />)}</div></section>)}
        <section className={styles.section} id="about"><header className={styles.sectionHead}><div><p className={styles.eyebrow}>BACKGROUND & EXPERIENCE</p><h2>About <span>소개 · 경력</span></h2></div></header><dl className={styles.background}>
          {e.region && <div><dt>Based in</dt><dd>{e.region}</dd></div>}
          {e.careerStartYear && <div><dt>Since</dt><dd>{e.careerStartYear}년부터 활동</dd></div>}
          {career.length > 0 && <div><dt>Experience</dt><dd><ol className={styles.career}>{career.map((item, index) => <li key={item.id || index}><div className={styles.careerHead}><h3>{item.role}</h3><span>{[item.start, item.current ? "현재" : item.end].filter(Boolean).join(" — ")}</span></div><p>{item.organization}</p>{item.description && <p className={styles.prose}>{item.description}</p>}{item.url && safeProfileLink(item.url) && <a className={styles.textLink} href={safeProfileLink(item.url)!} target="_blank" rel="noreferrer">관련 자료 ↗</a>}</li>)}</ol></dd></div>}
          {certifications.length > 0 && <div><dt>Certifications</dt><dd><ul className={styles.credentials}>{certifications.map((item, index) => <li key={index}><h3>{item.name}</h3><p>{[item.issuer, item.date].filter(Boolean).join(" · ")}</p></li>)}</ul></dd></div>}
          {hasSkills && <div><dt>Skills & tools</dt><dd><div className={styles.skillGroups}>{Boolean(e.skills?.length) && <p>{e.skills!.join(" · ")}</p>}{Boolean(e.genres?.length) && <p><span>장르</span>{e.genres!.join(" · ")}</p>}{gear.map((group) => <p key={group.category}><span>{group.category}</span>{group.names.join(" · ")}</p>)}</div></dd></div>}
          {hasVenues && <div><dt>Venues</dt><dd><ul className={styles.venues}>{experiences.map((experience, index) => <li key={index}><h3>{experience.venueName}</h3><p>{[experience.role, experience.period, experience.projectName].filter(Boolean).join(" · ")}</p></li>)}{extraVenues.map((venue) => <li key={venue.slug}><h3>{venue.name}</h3>{venue.experienceNote && <p>{venue.experienceNote}</p>}</li>)}</ul></dd></div>}
          {cv && <div><dt>Curriculum vitae</dt><dd><a className={styles.textLink} href={cv.url!} target="_blank" rel="noreferrer">이력서 보기 ↗</a></dd></div>}
          {!e.region && !e.careerStartYear && !career.length && !certifications.length && !hasSkills && !hasVenues && !cv && <div><dt>Focus</dt><dd>{e.roles.join(" · ") || e.displayName}</dd></div>}
        </dl></section>
        {contactLinks.length > 0 && <section className={`${styles.section} ${styles.contact}`} id="contact"><p className={styles.eyebrow}>CONTACT</p><h2>Let’s work together.</h2>{linkList()}</section>}
      </main>
      <footer className={styles.footer}><div><span>{e.displayName}</span><a href="/engineers">Powered by MATRIX</a></div>{!preview && <><a href={`/engineers/${encodeURIComponent(e.slug)}`}>업무 · 요금 / MATRIX 프로필 ↗</a><EngineerHomepageShare path={engineerHomepagePath(e.slug)} /></>}<a href="#homepage-top">Back to top ↑</a></footer>
    </div>
  </div>;
}
