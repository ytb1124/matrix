// 스크롤 → 타임라인 값(t) 변환. 기본 스크롤을 가로채지 않고 읽기만 합니다.
//
// 섹션은 [data-scene] 요소의 문서 순서대로 0,1,2…번이 됩니다.
//   t = i + (scrollY - top_i) / (top_{i+1} - top_i)
// 마지막 섹션은 페이지 끝까지를 0–1로 씁니다.
//
// 또한 섹션 안의 [data-at="0.3"] 요소에는 섹션 진행도가 0.3 이상이면 data-on을,
// [data-until="0.7"]가 있으면 0.7 이상일 때 data-past를 붙입니다(문장 등장/퇴장에 사용).

export type Listener = (t: number) => void;

export function createTimeline() {
  let root: HTMLElement | null = null;
  let sections: HTMLElement[] = [];
  let tops: number[] = [];
  let progress: number[] = [];
  let marks: { el: HTMLElement; section: number; at: number; until: number; flow: boolean; hasControls: boolean }[] = [];
  let t = 0;
  let headerOffset = 0;
  let end = 1;
  let raf = 0;
  const listeners = new Set<Listener>();

  const measure = () => {
    if (!root) return;
    sections = Array.from(root.querySelectorAll<HTMLElement>('[data-scene]'));
    headerOffset = parseFloat(getComputedStyle(root).getPropertyValue('--mx-header')) || 0;
    end = Math.max(root.getBoundingClientRect().bottom + window.scrollY - window.innerHeight + headerOffset, 1);
    tops = sections.map((s) => s.getBoundingClientRect().top + window.scrollY);
    progress = [];
    marks = [];
    const portrait = matchMedia('(max-width: 759px) and (orientation: portrait)').matches;
    sections.forEach((s, si) => {
      s.querySelectorAll<HTMLElement>('[data-at]').forEach((el) => marks.push({
        el,
        section: si,
        at: parseFloat(el.dataset.at!),
        until: el.dataset.until ? parseFloat(el.dataset.until) : Infinity,
        flow: portrait && s.dataset?.mobileFlow !== undefined,
        hasControls: el.tagName !== 'BUTTON' && !!el.querySelector('a, button, input, select'),
      }));
    });
  };

  const compute = () => {
    raf = 0;
    if (!root) return;
    // Geometry is cached by the resize observer, so scrolling never forces a layout read.
    const y = window.scrollY + headerOffset;
    let next = 0;
    for (let i = 0; i < sections.length; i++) {
      const start = tops[i];
      const stop = i + 1 < sections.length ? tops[i + 1] : Math.max(end, start + 1);
      if (y < stop || i === sections.length - 1) {
        next = i + Math.min(1, Math.max(0, (y - start) / (stop - start)));
        break;
      }
    }
    t = next;
    sections.forEach((s, i) => {
      const value = Math.min(1, Math.max(0, t - i));
      if (progress[i] === value) return;
      s.style.setProperty('--p', String(value));
      progress[i] = value;
    });
    for (const m of marks) {
      const local = t - m.section;
      m.el.toggleAttribute('data-on', m.flow || (local >= m.at && local < m.until));
      m.el.toggleAttribute('data-past', !m.flow && local >= m.until);
      // Hide whole control groups outside their scene, while keeping all three
      // step buttons available when their navigation rail is on screen.
      if (m.hasControls) {
        const inert = !m.flow && (local < m.at || local >= m.until);
        if (m.el.inert !== inert) m.el.inert = inert;
      }
    }
    listeners.forEach((l) => l(t));
  };

  const schedule = () => {
    if (!raf) raf = requestAnimationFrame(compute);
  };
  const onResize = () => {
    measure();
    schedule();
  };

  return {
    attach(element: HTMLElement) {
      root = element;
      root.setAttribute('data-enhanced', '');
      measure();
      compute();
      window.addEventListener('scroll', schedule, { passive: true });
      window.addEventListener('resize', onResize);
      const ro = new ResizeObserver(onResize);
      ro.observe(root);
      return () => {
        cancelAnimationFrame(raf);
        raf = 0;
        window.removeEventListener('scroll', schedule);
        window.removeEventListener('resize', onResize);
        ro.disconnect();
        element.removeAttribute('data-enhanced');
        // A resize into the mobile document must restore every control.
        marks.forEach(({ el }) => { el.inert = false; });
        root = null;
      };
    },
    get: () => t,
    subscribe(l: Listener) {
      listeners.add(l);
      l(t);
      return () => {
        listeners.delete(l);
      };
    },
    /** 섹션 i의 진행도 f 지점으로 스크롤 (키보드 탐색·점프 링크용) */
    scrollTo(i: number, f = 0) {
      if (!root) return;
      measure();
      const offset = parseFloat(getComputedStyle(root).getPropertyValue('--mx-header')) || 0;
      const start = tops[i] ?? 0;
      const stop = tops[i + 1] ?? document.documentElement.scrollHeight - window.innerHeight;
      window.scrollTo({ top: start + (stop - start) * f - offset, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    },
  };
}

export type Timeline = ReturnType<typeof createTimeline>;
