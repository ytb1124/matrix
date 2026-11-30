"use client";

// MATRIX 서비스 소개 — 독립 컴포넌트.
// 서버에서 공개 등록 데이터를 전달합니다: <MatrixIntro data={data} />
// 전역 스타일에 의존하지 않으며, 모든 스타일은 MatrixIntro.module.css에 한정됩니다.
// 폰트: Pretendard Variable을 사용합니다(사이트에 이미 로드되어 있으면 추가 작업 없음).

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createTimeline } from './timelineStore';
import { links as defaultLinks, type IntroLinks } from './content/links';
import { copy } from './content/copy';
import type { IntroData } from './content/data';
import { prefersReducedMotion } from './capability';
import { StageCanvas, type StageStatus } from './components/StageCanvas';
import { Hero } from './sections/Hero';
import { Problem } from './sections/Problem';
import { Signature } from './sections/Signature';
import { Explore } from './sections/Explore';
import { Trust } from './sections/Trust';
import { Finale } from './sections/Finale';
import s from './MatrixIntro.module.css';

export interface MatrixIntroProps {
  data: Promise<IntroData>;
  /** CTA 링크 덮어쓰기 */
  links?: Partial<IntroLinks>;
  className?: string;
}

type Zone = 'explore' | 'trust' | null;
const zoneOf = (t: number): Zone => (t >= 2.9 && t < 4.0 ? 'explore' : t >= 4.0 && t < 4.75 ? 'trust' : null);

const serverMotion = () => false;
const serverZone = () => null;
function subscribeMotion(listener: () => void) {
  const media = window.matchMedia('(prefers-reduced-motion: reduce)');
  media.addEventListener('change', listener);
  return () => media.removeEventListener('change', listener);
}

export function MatrixIntro({ data, links: override, className }: MatrixIntroProps) {
  const links = { ...defaultLinks, ...override };
  const rootRef = useRef<HTMLDivElement>(null);
  const [timeline] = useState(createTimeline);
  const reduced = useSyncExternalStore(subscribeMotion, prefersReducedMotion, serverMotion);
  const [status, setStatus] = useState<StageStatus>('loading');
  const zone = useSyncExternalStore(timeline.subscribe, () => zoneOf(timeline.get()), serverZone);
  const [exploreFocus, setExploreFocus] = useState<number[] | null>(null);
  const [trustFocus, setTrustFocus] = useState<number[] | null>(null);

  useEffect(() => timeline.attach(rootRef.current!), [timeline]);

  useEffect(() => {
    if (!timeline) return;
    return timeline.subscribe((t) => {
      rootRef.current?.toggleAttribute('data-scrolled', t > 2.85 && t < 4.9);
      rootRef.current?.toggleAttribute('data-hero', t < 0.6);
      rootRef.current?.toggleAttribute('data-finale', t > 4.85);
    });
  }, [timeline]);

  const onExploreFocus = useCallback((c: number[] | null) => setExploreFocus(c), []);
  const onTrustFocus = useCallback((c: number[] | null) => setTrustFocus(c), []);
  const focus = zone === 'explore' ? exploreFocus : zone === 'trust' ? trustFocus : null;

  return (
    <div
      ref={rootRef}
      className={`${s.root} ${className ?? ''}`}
      data-reduced={reduced || undefined}
      data-stage={status}
    >
      <a className={s.skip} href="#mx-main">
        {copy.ui.skip}
      </a>
      <StageCanvas timeline={timeline} focus={focus} reducedMotion={reduced} onStatus={setStatus} />
      {status === 'fallback' && <p className={s.srOnly}>{copy.ui.fallback}</p>}

      <main id="mx-main" tabIndex={-1} className={s.content}>
        <Hero links={links} />
        <Problem />
        <Signature timeline={timeline} />
        <Explore data={data} links={links} onFocus={onExploreFocus} />
        <Trust onFocus={onTrustFocus} />
        <Finale links={links} />
      </main>
    </div>
  );
}
