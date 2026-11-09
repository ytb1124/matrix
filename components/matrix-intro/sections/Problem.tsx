import { copy } from '../content/copy';
import s from '../MatrixIntro.module.css';

export function Problem() {
  const c = copy.problem;
  return (
    <section data-scene="problem" className={`${s.scene} ${s.problem}`} aria-labelledby="mx-problem-title">
      <div className={s.pin}>
        <div className={s.copyCol}>
          <p className={`${s.index} ${s.reveal}`} data-at="0" data-until="0.62">{c.index}</p>
          <h2 id="mx-problem-title" className={`${s.h2} ${s.reveal}`} data-at="0" data-until="0.62">
            {c.title.map((l) => (
              <span key={l} className={s.line}>{l}</span>
            ))}
          </h2>
          <ul className={s.sourceList}>
            {c.lines.map((l, i) => (
              <li key={l.source} className={s.reveal} data-at={0.08 + i * 0.08} data-until="0.62">
                <span className={s.sourceTag}>{l.source}</span>
                <span>{l.text}</span>
              </li>
            ))}
          </ul>
          <p className={`${s.outro} ${s.reveal}`} data-at="0.42" data-until="0.62">{c.outro}</p>
        </div>
      </div>
    </section>
  );
}
