import { useState } from 'react';
import { copy } from '../content/copy';
import { statusCells } from '../scene/status';
import s from '../MatrixIntro.module.css';

type Key = (typeof copy.trust.states)[number]['key'];

const verifiedCells = Array.from({ length: 64 }, (_, i) => i).filter(
  (i) => !statusCells.unknown.includes(i) && !statusCells.provided.includes(i),
);
const cellsFor: Record<Key, number[]> = {
  verified: verifiedCells,
  provided: statusCells.provided,
  unknown: statusCells.unknown,
};

export function Trust({ onFocus }: { onFocus: (cells: number[] | null) => void }) {
  const c = copy.trust;
  const [pinned, setPinned] = useState<Key | null>(null);

  const preview = (k: Key | null) => onFocus(k ? cellsFor[k] : pinned ? cellsFor[pinned] : null);

  return (
    <section data-scene="trust" data-mobile-flow className={`${s.scene} ${s.trust}`} aria-labelledby="mx-trust-title">
      <div className={s.pin}>
        <div className={s.copyCol}>
          <p className={`${s.index} ${s.reveal}`} data-at="0" data-until="0.7">{c.index}</p>
          <h2 id="mx-trust-title" className={`${s.h2} ${s.reveal}`} data-at="0" data-until="0.7">
            {c.title.map((l) => (
              <span key={l} className={s.line}>{l}</span>
            ))}
          </h2>
          <p className={`${s.body} ${s.reveal}`} data-at="0.04" data-until="0.7">{c.body}</p>
          <ul className={`${s.states} ${s.reveal}`} data-at="0.1" data-until="0.7" onMouseLeave={() => preview(null)}>
            {c.states.map((st) => (
              <li key={st.key}>
                <button
                  type="button"
                  className={s.state}
                  data-state={st.key}
                  aria-pressed={pinned === st.key}
                  onMouseEnter={() => preview(st.key)}
                  onFocus={() => preview(st.key)}
                  onBlur={() => preview(null)}
                  onClick={() => {
                    const next = pinned === st.key ? null : st.key;
                    setPinned(next);
                    onFocus(next ? cellsFor[next] : null);
                  }}
                >
                  <span className={s.stateMark} aria-hidden="true" />
                  <span className={s.stateText}>
                    <strong>{st.label}</strong>
                    <span>{st.desc}</span>
                    <code>{st.meta}</code>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <p className={`${s.closing} ${s.reveal}`} data-at="0.22" data-until="0.7">{c.closing}</p>
        </div>
      </div>
    </section>
  );
}
