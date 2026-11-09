import { copy } from '../content/copy';
import type { IntroLinks } from '../content/links';
import { IntroActions } from '../components/IntroActions';
import s from '../MatrixIntro.module.css';

export function Finale({ links }: { links: IntroLinks }) {
  const c = copy.finale;
  return (
    <section data-scene="finale" className={`${s.scene} ${s.finale}`} aria-labelledby="mx-finale-title">
      <div className={s.pin}>
        <div className={s.finaleCol}>
          <p className={`${s.index} ${s.reveal}`} data-at="0.3">{c.index}</p>
          <h2 id="mx-finale-title" className={`${s.display} ${s.reveal}`} data-at="0.34">
            {c.title.map((l) => (
              <span key={l} className={s.line}>{l}</span>
            ))}
          </h2>
          <p className={`${s.origin} ${s.reveal}`} data-at="0.44">{c.origin}</p>
          <div className={`${s.ctas} ${s.ctasCenter} ${s.reveal}`} data-at="0.5">
            <IntroActions links={links} />
          </div>
        </div>
      </div>
    </section>
  );
}
