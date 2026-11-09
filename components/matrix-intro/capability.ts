import type { Quality } from './scene/MatrixScene';

export const mobileIntroQuery = '(max-width: 1023px)';

export function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}

export function detectQuality(): Quality {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if (nav.connection?.saveData) return 'low';
  if (window.matchMedia(mobileIntroQuery).matches) return 'low';
  if ((nav.hardwareConcurrency ?? 8) <= 4) return 'low';
  if (nav.deviceMemory !== undefined && nav.deviceMemory <= 4) return 'low';
  const params = new URLSearchParams(location.search);
  if (params.get('quality') === 'low') return 'low';
  return 'high';
}

export function prefersReducedMotion() {
  const q = new URLSearchParams(location.search).get('motion');
  if (q === 'reduce') return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** ?webgl=off 로 대체 화면을 강제로 확인할 수 있습니다 */
export function webglForcedOff() {
  return new URLSearchParams(location.search).get('webgl') === 'off';
}
