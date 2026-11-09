import type { CSSProperties } from 'react';
import { copy } from '../content/copy';
import type { IntroLinks } from '../content/links';
import { IntroActions } from '../components/IntroActions';
import s from '../MatrixIntro.module.css';

export function Hero({ links }: { links: IntroLinks }) {
  const c = copy.hero;
  return (
    <section data-scene="hero" className={s.hero} aria-labelledby="mx-hero-title">
      <div className={s.heroInner}>
        <p className={`${s.eyebrow} ${s.intro}`} style={{ '--d': 0 } as CSSProperties}>{c.eyebrow}</p>
        <h1 id="mx-hero-title" className={s.display}>
          {c.title.map((line, i) => (
            <span key={line} className={`${s.line} ${s.intro}`} style={{ '--d': i + 1 } as CSSProperties}>
              {line}
            </span>
          ))}
        </h1>
        <p className={`${s.lead} ${s.intro}`} style={{ '--d': 3 } as CSSProperties}>{c.body}</p>
        <div className={s.heroShortcuts}>
          <a className={s.btnPrimary} href={links.venues}>{c.ctaVenues}<Arrow /></a>
          <a className={s.btnGhost} href={links.engineers}>{c.ctaEngineers}<Arrow /></a>
        </div>
        <div className={s.heroAccount}>
          <IntroActions links={links} showExplore={false} />
        </div>
      </div>
    </section>
  );
}

export function Arrow() {
  return (
    <svg className={s.arrow} width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path d="M3 9h11M10 4.5 14.5 9 10 13.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
