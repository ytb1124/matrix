// WebGL을 쓸 수 없거나 3D 장면을 준비하는 동안 보여 주는 2D 버전.
// 같은 타임라인을 구독해 '흩어짐 → 정렬 → 로고 → 무대' 흐름을 CSS 전환으로 재현합니다.
import { useEffect, useMemo, useRef, type CSSProperties } from 'react';
import type { Timeline } from '../timelineStore';
import { fragments } from '../content/fragments';
import { mulberry32 } from '../scene/math';
const logoUrl = '/matrix-logo.png';
import s from '../MatrixIntro.module.css';

interface Props {
  timeline: Timeline | null;
  focus: number[] | null;
  active: boolean;
  unknownCells: number[];
}

function phaseOf(t: number) {
  if (t < 0.7) return 'cloud';
  if (t < 1.85) return 'scatter';
  if (t < 2.25) return 'grid';
  if (t < 2.5) return 'logo';
  if (t < 2.9) return 'connect';
  if (t < 4.0) return 'side';
  if (t < 4.8) return 'trust';
  return 'stage';
}

export function Fallback({ timeline, focus, active, unknownCells }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const cells = useMemo(() => {
    const r = mulberry32(11);
    return fragments.map((f, i) => ({
      f,
      i,
      cx: (r() - 0.5) * 140,
      cy: (r() - 0.5) * 120,
      cr: (r() - 0.5) * 50,
      sx: ([-90, -10, 80, -50, 60][f.sourceIndex] + (r() - 0.5) * 40),
      sy: ([-50, -70, -40, 50, 55][f.sourceIndex] + (r() - 0.5) * 30),
      sr: (r() - 0.5) * 20,
    }));
  }, []);
  const unknown = useMemo(() => new Set(unknownCells), [unknownCells]);
  const focused = useMemo(() => new Set(focus ?? []), [focus]);

  useEffect(() => {
    if (!timeline) return;
    return timeline.subscribe((t) => {
      if (ref.current) ref.current.dataset.phase = phaseOf(t);
    });
  }, [timeline]);

  return (
    <div ref={ref} className={s.fallback} data-active={active || undefined} data-phase="cloud">
      <div className={s.fbGrid}>
        {cells.map((c) => (
          <div
            key={c.i}
            className={s.fbCell}
            data-unknown={unknown.has(c.i) || undefined}
            data-focus={focused.has(c.i) || undefined}
            style={
              {
                '--cx': `${c.cx}%`, '--cy': `${c.cy}%`, '--cr': `${c.cr}deg`,
                '--sx': `${c.sx}%`, '--sy': `${c.sy}%`, '--sr': `${c.sr}deg`,
                '--col': c.i % 8, '--row': Math.floor(c.i / 8),
                '--logo': `url(${logoUrl})`,
              } as CSSProperties
            }
          >
            <span className={s.fbFront}>
              <em>{c.f.source}</em>
              {c.f.text}
            </span>
            <span className={s.fbBack} />
          </div>
        ))}
      </div>
    </div>
  );
}
