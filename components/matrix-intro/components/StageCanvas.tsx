import { useEffect, useRef, useState } from 'react';
import type { MatrixScene, LabelFrame } from '../scene/MatrixScene';
import { statusCells } from '../scene/status';
import { detectQuality, hasWebGL, webglForcedOff } from '../capability';
import type { Timeline } from '../timelineStore';
import { Fallback } from './Fallback';
import { copy } from '../content/copy';
import s from '../MatrixIntro.module.css';

export type StageStatus = 'loading' | 'ready' | 'fallback';

interface Props {
  timeline: Timeline | null;
  focus: number[] | null;
  reducedMotion: boolean;
  onStatus?: (s: StageStatus) => void;
}

const labelText: Record<LabelFrame['key'], string> = {
  people: copy.signature.nodes.people,
  space: copy.signature.nodes.space,
  tech: copy.signature.nodes.tech,
  hub: copy.signature.nodes.hub,
};

const isInteractive = (el: EventTarget | null) =>
  el instanceof Element && !!el.closest('a, button, input, select, textarea, label, [role="tab"], [role="button"], [data-no-ripple]');

export function StageCanvas({ timeline, focus, reducedMotion, onStatus }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const sceneRef = useRef<MatrixScene | null>(null);
  const [status, setStatus] = useState<StageStatus>('loading');

  useEffect(() => onStatus?.(status), [status, onStatus]);

  // 장면 생성 — 실패하면 대체 화면 유지
  useEffect(() => {
    if (!timeline) return;
    if (reducedMotion || webglForcedOff()) {
      setStatus('fallback');
      return;
    }
    setStatus('loading');
    const canvas = canvasRef.current!;
    const wrap = wrapRef.current!;
    let disposed = false;
    let scene: MatrixScene | null = null;
    let released = false;
    const cleanups: (() => void)[] = [];
    const release = () => {
      if (released) return;
      released = true;
      cleanups.forEach((cleanup) => cleanup());
      scene?.dispose();
      if (sceneRef.current === scene) sceneRef.current = null;
    };

    const initialize = async () => {
      try {
        if (disposed) return;
        if (!hasWebGL()) {
          setStatus('fallback');
          return;
        }
        // three.js와 장면 코드는 별도 청크로 지연 로딩 — 본문·버튼은 먼저 그려집니다
        const { MatrixScene } = await import('../scene/MatrixScene');
        if (disposed) return;
        scene = new MatrixScene(canvas, {
          quality: detectQuality(),
          reducedMotion,
          onPerformance: new URLSearchParams(location.search).get('perf') === '1'
            ? (sample) => { canvas.dataset.performance = JSON.stringify(sample); }
            : undefined,
          onLabels: (labels) => {
            for (const l of labels) {
              const el = labelRefs.current[l.key];
              if (!el || (l.opacity === 0 && el.style.opacity === '0')) continue;
              el.style.transform = `translate3d(${l.x.toFixed(1)}px, ${l.y.toFixed(1)}px, 0)`;
              el.style.opacity = l.opacity.toFixed(3);
            }
          },
        });
        await scene.init();
        if (disposed) {
          release();
          return;
        }
        sceneRef.current = scene;

        const resize = () => scene!.resize(wrap.clientWidth, wrap.clientHeight);
        resize();
        const ro = new ResizeObserver(resize);
        ro.observe(wrap);
        cleanups.push(() => ro.disconnect());

        cleanups.push(timeline.subscribe((t) => scene!.setTarget(t)));

        // 화면 밖이거나 탭이 숨겨지면 렌더링 중지
        let visible = true;
        const sync = () => (visible && !document.hidden ? scene!.start() : scene!.stop());
        const io = new IntersectionObserver(([e]) => {
          visible = e.isIntersecting;
          sync();
        });
        io.observe(wrap.parentElement ?? wrap);
        document.addEventListener('visibilitychange', sync);
        cleanups.push(() => {
          io.disconnect();
          document.removeEventListener('visibilitychange', sync);
        });

        // 포인터: 마우스는 호버, 터치는 탭 위치에서 파동
        let touchTimer = 0;
        let touchStart: { id: number; x: number; y: number; time: number } | null = null;
        const norm = (e: PointerEvent) => {
          const r = wrap.getBoundingClientRect();
          return [((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1)] as const;
        };
        const onMove = (e: PointerEvent) => {
          if (e.pointerType !== 'mouse') {
            if (touchStart && Math.hypot(e.clientX - touchStart.x, e.clientY - touchStart.y) >= 10) touchStart = null;
            return;
          }
          const rect = wrap.getBoundingClientRect();
          if (e.clientY < rect.top || e.clientY > rect.bottom || isInteractive(e.target)) {
            scene!.setPointer(0, 0, false);
            return;
          }
          const [x, y] = norm(e);
          scene!.setPointer(x, y, true);
        };
        const onLeave = () => scene!.setPointer(0, 0, false);
        const applyTap = (e: PointerEvent) => {
          if (!(e.target instanceof Node) || !wrap.parentElement?.parentElement?.contains(e.target) || isInteractive(e.target)) return;
          const rect = wrap.getBoundingClientRect();
          if (e.clientY < rect.top || e.clientY > rect.bottom) return;
          const [x, y] = norm(e);
          scene!.ripple(x, y);
          if (e.pointerType !== 'mouse') {
            scene!.setPointer(x, y, true);
            clearTimeout(touchTimer);
            touchTimer = window.setTimeout(() => scene!.setPointer(0, 0, false), 900);
          }
        };
        const onDown = (e: PointerEvent) => {
          if (e.pointerType === 'mouse') { applyTap(e); return; }
          if (isInteractive(e.target)) return;
          touchStart = { id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp };
        };
        const onUp = (e: PointerEvent) => {
          const start = touchStart;
          touchStart = null;
          if (start && start.id === e.pointerId && e.timeStamp - start.time < 500 &&
              Math.hypot(e.clientX - start.x, e.clientY - start.y) < 10) applyTap(e);
        };
        const onCancel = () => { touchStart = null; };
        window.addEventListener('pointermove', onMove, { passive: true });
        document.documentElement.addEventListener('pointerleave', onLeave);
        window.addEventListener('pointerdown', onDown, { passive: true });
        window.addEventListener('pointerup', onUp, { passive: true });
        window.addEventListener('pointercancel', onCancel, { passive: true });
        cleanups.push(() => {
          window.removeEventListener('pointermove', onMove);
          document.documentElement.removeEventListener('pointerleave', onLeave);
          window.removeEventListener('pointerdown', onDown);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onCancel);
          clearTimeout(touchTimer);
        });

        const onLost = (e: Event) => {
          e.preventDefault();
          release();
          setStatus('fallback');
        };
        canvas.addEventListener('webglcontextlost', onLost);
        cleanups.push(() => canvas.removeEventListener('webglcontextlost', onLost));

        scene.renderOnce();
        sync();
        setStatus('ready');
      } catch (err) {
        console.warn('[MatrixIntro] 3D 장면을 시작하지 못해 대체 화면을 사용합니다.', err);
        release();
        if (!disposed) setStatus('fallback');
      }
    };

    // Keep the large scene download out of the initial document load.
    const idle = typeof window.requestIdleCallback === 'function';
    let start: number | undefined;
    const schedule = () => {
      start = idle
        ? window.requestIdleCallback(() => void initialize(), { timeout: 1500 })
        : window.setTimeout(() => void initialize(), 250);
    };
    if (document.readyState === 'complete') schedule();
    else window.addEventListener('load', schedule, { once: true });

    return () => {
      disposed = true;
      window.removeEventListener('load', schedule);
      if (start !== undefined) {
        if (idle) window.cancelIdleCallback(start);
        else window.clearTimeout(start);
      }
      // An initializing scene releases itself after init resolves; an active one
      // is released now, including observers, event handlers and GPU resources.
      if (sceneRef.current === scene) release();
    };
  }, [timeline, reducedMotion]);

  useEffect(() => {
    sceneRef.current?.setFocus(focus);
  }, [focus, status]);

  return (
    <div className={s.stage} aria-hidden="true" data-status={status}>
      <div ref={wrapRef} className={s.stageInner}>
        {status !== 'ready' && <Fallback timeline={timeline} focus={focus} active unknownCells={statusCells.unknown} />}
        <canvas ref={canvasRef} className={s.canvas} />
        <div className={s.labels}>
          {(Object.keys(labelText) as LabelFrame['key'][]).map((k) => (
            <span key={k} ref={(el) => void (labelRefs.current[k] = el)} className={s.nodeLabel} data-key={k}>
              <span className={s.nodeLabelText}>{labelText[k]}</span>
            </span>
          ))}
        </div>
        <div className={s.vignette} />
      </div>
    </div>
  );
}
