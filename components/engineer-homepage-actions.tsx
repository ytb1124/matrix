"use client";

/* eslint-disable @next/next/no-img-element */
import { useLanguage } from "@/components/language-provider";
import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

export function EngineerHomepageShare({ path }: { path: string }) {
  const { href } = useLanguage();
  const [message, setMessage] = useState("");
  const [fallbackUrl, setFallbackUrl] = useState("");
  const copy = async () => {
    const url = decodeURI(new URL(href(path), window.location.origin).href);
    try { await navigator.clipboard.writeText(url); setFallbackUrl(""); setMessage("개인 홈페이지 주소를 복사했습니다."); }
    catch { setFallbackUrl(url); setMessage("아래 주소를 선택해 복사해 주세요."); }
  };
  return <div className="engineer-homepage-share"><button type="button" onClick={() => void copy()}>주소 복사 ↗</button><span role="status">{message}</span>{fallbackUrl && <input aria-label="복사할 개인 홈페이지 주소" readOnly value={fallbackUrl} onFocus={(event) => event.target.select()} />}</div>;
}

export function EngineerHomepageImage({ src, alt, className, children, eager = false }: { src: string | null; alt: string; className: string; children?: ReactNode; eager?: boolean }) {
  const [failed, setFailed] = useState<string | null>(null);
  return <div className={className}>{src && src !== failed ? <img src={src} alt={alt} loading={eager ? "eager" : "lazy"} onError={() => setFailed(src)} /> : children}</div>;
}

/** Already sanitized on the server: every URL here is http(s) or empty. */
export type HomepageWork = {
  title: string; category: string; categoryLabel: string; date: string; year: string;
  artist: string; venue: string; role: string; roleDescription: string; description: string;
  imageUrl: string | null; links: Array<{ label: string; url: string }>; featured: boolean;
};

const PAGE = 24;
const shortLabel = (label: string) => label.replace(/\s*·\s*/g, "·").replace("음반·음악 제작", "음반·제작").replace("기타 프로젝트", "기타");

export function EngineerHomepageWorks({ works, styles: s }: { works: HomepageWork[]; styles: Record<string, string> }) {
  const { t } = useLanguage();
  // Featured work leads; the rest follow newest year first, keeping the owner's order within a year.
  const items = useMemo(() => {
    const year = (work: HomepageWork) => Number(work.year) || 0;
    return [...works.filter((work) => work.featured), ...works.filter((work) => !work.featured).map((work, index) => ({ work, index }))
      .sort((a, b) => year(b.work) - year(a.work) || a.index - b.index).map(({ work }) => work)];
  }, [works]);
  const categories = useMemo(() => {
    const seen = new Map<string, { label: string; count: number }>();
    for (const work of items) seen.set(work.category, { label: work.categoryLabel, count: (seen.get(work.category)?.count ?? 0) + 1 });
    return [...seen.entries()];
  }, [items]);
  const years = useMemo(() => [...new Set(items.map((work) => work.year).filter(Boolean))].sort((a, b) => b.localeCompare(a)), [items]);

  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [year, setYear] = useState("");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState<number | null>(null);

  const q = query.trim().toLocaleLowerCase();
  const matches = (work: HomepageWork) => (category === "all" || work.category === category) && (!year || work.year === year) &&
    (!q || [work.title, work.artist, work.venue, work.role, work.description].flatMap(text => [text, t(text)]).join(" ").toLocaleLowerCase().includes(q));
  const visible = items.filter(matches);
  const visibleIndex = new Map(visible.map((work, index) => [work, index]));
  const reset = () => { setShown(PAGE); setOpen(null); };

  const current = open === null ? null : visible[open] ?? null;
  useEffect(() => {
    if (!current) return;
    const step = (delta: number) => setOpen((index) => index === null ? index : (index + delta + visible.length) % visible.length);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(null);
      if (event.key === "ArrowRight") step(1);
      if (event.key === "ArrowLeft") step(-1);
    };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = overflow; };
  }, [current, visible.length]);

  const tags = (work: HomepageWork) => <span className={s.tags}>{work.featured && <span className={`${s.tag} ${s.tagPick}`}>대표</span>}<span className={`${s.tag} ${s[`tag-${work.category}`] ?? ""}`}>{shortLabel(work.categoryLabel)}</span></span>;
  const openWork = (work: HomepageWork) => { const index = visibleIndex.get(work); if (index !== undefined) setOpen(index); };

  return <>
    <div className={s.bar}>
      <div className={s.cats} role="group" aria-label="작업 분류">
        {([["all", { label: "전체", count: items.length }], ...categories] as Array<[string, { label: string; count: number }]>).map(([key, { label, count }]) =>
          <button type="button" key={key} aria-pressed={category === key} className={category === key ? s.catOn : undefined} onClick={() => { setCategory(key); reset(); }}>{shortLabel(label)}<sup>{count}</sup></button>)}
      </div>
      <div className={s.tools}>
        <input type="search" placeholder="Search" aria-label="작업 검색" value={query} onChange={(event) => { setQuery(event.target.value); reset(); }} />
        {years.length > 1 && <select aria-label="연도" value={year} onChange={(event) => { setYear(event.target.value); reset(); }}><option value="">Year</option>{years.map((value) => <option key={value} value={value}>{value}</option>)}</select>}
        <span className={s.count}>{visible.length} results</span>
        <div className={s.views}>
          <button type="button" aria-pressed={view === "grid"} className={view === "grid" ? s.viewOn : undefined} onClick={() => setView("grid")}>Grid</button>
          <button type="button" aria-pressed={view === "list"} className={view === "list" ? s.viewOn : undefined} onClick={() => setView("list")}>List</button>
        </div>
      </div>
    </div>

    {visible.length === 0 && <p className={s.empty}>검색 결과가 없습니다.</p>}
    {view === "grid" ? <div className={s.grid}>{items.map((work, index) => {
      const position = visibleIndex.get(work);
      return <article key={index} className={s.card} hidden={position === undefined || position >= shown}>
        <button type="button" className={s.cardButton} onClick={() => openWork(work)} aria-label={`${work.title} 자세히 보기`}>
          <EngineerHomepageImage className={work.imageUrl ? s.cardImage : `${s.cardImage} ${s.cardImageEmpty}`} src={work.imageUrl} alt="">
            <span>{work.title}</span>
          </EngineerHomepageImage>
        </button>
        <h3>{work.title}</h3>
        <div className={s.cardMeta}>{tags(work)}<span>{work.year}</span></div>
      </article>;
    })}</div> : <div className={s.list} role="list">{visible.map((work, index) =>
      <button type="button" role="listitem" key={index} className={s.listRow} onClick={() => setOpen(index)}>
        <span className={s.listDate}>{work.date || "—"}</span><span className={s.listTitle}>{work.title}</span><span className={s.listVenue}>{work.venue || "—"}</span>{tags(work)}<span className={s.listRole}>{work.role}</span>
      </button>)}</div>}
    {view === "grid" && visible.length > shown && <button type="button" className={s.more} onClick={() => setShown((value) => value + PAGE)}>더 보기 ({visible.length - shown})</button>}

    {current && <>
      <div className={s.dim} onClick={() => setOpen(null)} aria-hidden="true" />
      <aside className={s.panel} role="dialog" aria-modal="true" aria-label={current.title}>
        <div className={s.panelTop}>
          <button type="button" onClick={() => setOpen(null)} autoFocus>닫기 ✕</button>
          {visible.length > 1 && <div><button type="button" onClick={() => setOpen((open! - 1 + visible.length) % visible.length)}>← 이전</button><button type="button" onClick={() => setOpen((open! + 1) % visible.length)}>다음 →</button></div>}
        </div>
        <EngineerHomepageWorkDetail work={current} styles={s} />
      </aside>
    </>}
  </>;
}

/** Body of the work detail panel; rendered on demand and exported for tests. */
export function EngineerHomepageWorkDetail({ work: current, styles: s }: { work: HomepageWork; styles: Record<string, string> }) {
  return <>
        {current.imageUrl && <EngineerHomepageImage key={current.imageUrl} className={s.panelImage} src={current.imageUrl} alt={current.title} eager />}
        <div className={s.panelBody}>
          <span className={s.tags}>{current.featured && <span className={`${s.tag} ${s.tagPick}`}>대표</span>}<span className={`${s.tag} ${s[`tag-${current.category}`] ?? ""}`}>{shortLabel(current.categoryLabel)}</span></span>
          <h3>{current.title}</h3>
          <dl>
            {current.date && <><dt>일시</dt><dd>{current.date}</dd></>}
            {current.artist && <><dt>아티스트</dt><dd>{current.artist}</dd></>}
            {current.venue && <><dt>장소</dt><dd>{current.venue}</dd></>}
            {current.role && <><dt>역할</dt><dd>{current.role}</dd></>}
          </dl>
          {[current.description, current.roleDescription].filter((text) => text && text !== current.role).map((text, index) => <p key={index}>{text}</p>)}
          {current.links.length > 0 && <ul className={s.panelLinks}>{current.links.map((link, index) => <li key={index}><a href={link.url} target="_blank" rel="noreferrer"><span>{link.label}</span><span aria-hidden="true">↗</span></a></li>)}</ul>}
        </div>
  </>;
}
