import type { Timeline } from '../timelineStore';
import { copy } from '../content/copy';
import s from '../MatrixIntro.module.css';

// 섹션 진행도 기준 비트 구간 [시작, 끝). timeline.ts의 align/flip/signal 구간과 맞물립니다.
const beats: [number, number][] = [
  [0.0, 0.27],
  [0.27, 0.53],
  [0.53, 0.82],
];
const railLabels = ['정렬', '구조', '연결'];

export function Signature({ timeline }: { timeline: Timeline | null }) {
  const c = copy.signature;
  return (
    <section data-scene="signature" className={`${s.scene} ${s.signature}`} aria-labelledby="mx-signature-title">
      <h2 id="mx-signature-title" className={s.srOnly}>MATRIX가 정보를 연결하는 방식</h2>
      <div className={s.pin}>
        <div className={s.copyCol}>
          <p className={`${s.index} ${s.reveal}`} data-at="0" data-until="0.86">{c.index}</p>
          <div className={s.beats}>
            {c.beats.map((b, i) => (
              <article key={b.key} className={s.beat} data-at={beats[i][0] + (i === 0 ? 0.02 : 0)} data-until={beats[i][1]}>
                <h3 className={s.h2}>
                  {b.title.map((l) => (
                    <span key={l} className={s.line}>{l}</span>
                  ))}
                </h3>
                <p className={s.body}>{b.body}</p>
              </article>
            ))}
          </div>
          <nav className={`${s.rail} ${s.reveal}`} data-at="0" data-until="0.86" aria-label="MATRIX 장면 단계">
            {railLabels.map((label, i) => (
              <button
                key={label}
                type="button"
                className={s.railItem}
                data-at={beats[i][0]}
                data-until={beats[i][1]}
                onClick={() => timeline?.scrollTo(2, beats[i][0] + 0.12)}
              >
                <i aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </nav>
        </div>
      </div>
    </section>
  );
}
