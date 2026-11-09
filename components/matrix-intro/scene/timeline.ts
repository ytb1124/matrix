// 스크롤 타임라인. t는 섹션 인덱스 + 섹션 내 진행도(0–1)입니다.
//   0 히어로 · 1 문제 · 2 시그니처 · 3 탐색 · 4 태도 · 5 마지막 장면 (6 = 페이지 끝)
// 장면의 모든 상태는 t의 순수 함수이므로, 스크롤을 되돌리면 같은 경로를 거꾸로 지나갑니다.

import { range, smooth, easeInOut, lerp } from './math';

/** 장면 단계별 전환 구간. 인수인계 문서의 표와 1:1로 대응합니다. */
export const phases = {
  /** 히어로의 별자리 → 출처별로 흩어진 조각 */
  scatter: [0.45, 1.05],
  /** 조각이 8×8 격자로 정렬 (행 단위로 시차) */
  align: [1.8, 2.22],
  /** 대각선 파동으로 뒤집히며 MATRIX 로고가 드러남 */
  flip: [2.25, 2.47],
  /** 격자선을 따라 신호가 흐르고 사람·공간·기술 노드가 연결됨 */
  signal: [2.5, 2.72],
  /** 노드 라벨 노출 구간 */
  labels: [2.55, 2.95],
  /** 격자가 탐색 영역 옆으로 이동 */
  toExplore: [2.82, 3.08],
  /** 태도 섹션: 미확인 칸이 비워짐 */
  hollow: [4.02, 4.3],
  /** 격자가 눕혀져 무대 바닥이 됨 */
  toStage: [4.72, 5.3],
  /** 트러스 프레임이 올라옴 */
  frame: [5.15, 5.55],
  /** 조명이 켜짐 */
  light: [5.4, 5.8],
} as const;

export const p = (t: number, key: keyof typeof phases) => range(t, phases[key][0], phases[key][1]);

interface GroupKey {
  t: number;
  /** 데스크톱 위치 / 모바일 위치 */
  pos: [number, number, number];
  posM: [number, number, number];
  rotX: number;
  rotY: number;
  scale: number;
  scaleM: number;
}

// 격자(로고) 그룹의 키프레임
/** 마지막 장면의 무대 배치. 프레임·조명도 이 값을 기준으로 놓입니다. */
export const stageLayout = { y: -2.4, z: -1.0, scale: 0.94, yM: -2.0, scaleM: 1.0 } as const;

export const groupKeys: GroupKey[] = [
  { t: 0.0, pos: [6.3, 0.1, -3.2], posM: [0, -6, 0], rotX: 0.3, rotY: -0.55, scale: 0.8, scaleM: 0.84 },
  { t: 1.0, pos: [3.0, 0, 0], posM: [0, 3.2, 0], rotX: 0, rotY: -0.08, scale: 0.86, scaleM: 1.0 },
  { t: 1.8, pos: [3.0, 0, 0], posM: [0, 3.2, 0], rotX: 0, rotY: -0.08, scale: 0.86, scaleM: 1.0 },
  { t: 2.2, pos: [2.95, 0, 0], posM: [0, 3.2, 0], rotX: 0, rotY: -0.2, scale: 0.68, scaleM: 1.0 },
  { t: 2.5, pos: [3.0, 0, 0], posM: [0, 3.2, 0], rotX: 0.04, rotY: -0.12, scale: 0.68, scaleM: 1.0 },
  { t: 2.8, pos: [3.0, -0.1, 0], posM: [0, 3.2, 0], rotX: 0.08, rotY: -0.22, scale: 0.7, scaleM: 1.0 },
  { t: 3.1, pos: [3.8, -0.1, -0.6], posM: [0, 3.2, 0], rotX: 0.12, rotY: -0.42, scale: 0.68, scaleM: 1.0 },
  { t: 3.85, pos: [3.8, -0.1, -0.6], posM: [0, 3.2, 0], rotX: 0.12, rotY: -0.42, scale: 0.68, scaleM: 1.0 },
  { t: 4.08, pos: [3.35, 0, 0], posM: [0, 3.2, 0], rotX: 0.02, rotY: -0.3, scale: 0.66, scaleM: 1.0 },
  { t: 4.7, pos: [3.35, 0, 0], posM: [0, 3.2, 0], rotX: 0.02, rotY: -0.3, scale: 0.66, scaleM: 1.0 },
  { t: 5.3, pos: [0, stageLayout.y, stageLayout.z], posM: [0, stageLayout.yM, stageLayout.z], rotX: -Math.PI / 2, rotY: 0, scale: stageLayout.scale, scaleM: stageLayout.scaleM },
  { t: 6.0, pos: [0, stageLayout.y, stageLayout.z], posM: [0, stageLayout.yM, stageLayout.z], rotX: -Math.PI / 2, rotY: 0, scale: stageLayout.scale, scaleM: stageLayout.scaleM },
];

interface CamKey {
  t: number;
  pos: [number, number, number];
  look: [number, number, number];
  /** 모바일 전용 값(없으면 데스크톱 값 + z 1.5) */
  posM?: [number, number, number];
  lookM?: [number, number, number];
}

export const camKeys: CamKey[] = [
  { t: 0.0, pos: [0, 0.6, 13.5], look: [0, 0, 0] },
  { t: 1.2, pos: [0.4, 0.2, 12], look: [0.4, 0, -1] },
  { t: 1.8, pos: [0, 0, 12.5], look: [0, 0, 0] },
  { t: 2.5, pos: [0, 0, 12.2], look: [0, 0, 0] },
  { t: 2.8, pos: [0, -0.2, 12.4], look: [0, 0, 0] },
  { t: 3.1, pos: [0, 0, 13], look: [0, 0, 0] },
  { t: 4.7, pos: [0, 0, 12.6], look: [0, 0, 0], posM: [0, 0, 14.1], lookM: [0, 0, 0] },
  { t: 5.3, pos: [0, 3.4, 18.5], look: [0, 0.1, -1], posM: [0, 3.4, 17], lookM: [0, 2.3, -1] },
  { t: 6.0, pos: [0, 2.3, 16.0], look: [0, 0.3, -1], posM: [0, 3.2, 0], lookM: [0, 2.45, -1] },
];

function sample<K extends { t: number }>(keys: K[], t: number): [K, K, number] {
  if (t <= keys[0].t) return [keys[0], keys[0], 0];
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (t <= b.t) return [a, b, easeInOut(range(t, a.t, b.t))];
  }
  const last = keys[keys.length - 1];
  return [last, last, 0];
}

export function groupAt(t: number, mobile: boolean) {
  const [a, b, k] = sample(groupKeys, t);
  const pa = mobile ? a.posM : a.pos;
  const pb = mobile ? b.posM : b.pos;
  return {
    pos: [lerp(pa[0], pb[0], k), lerp(pa[1], pb[1], k), lerp(pa[2], pb[2], k)] as const,
    rotX: lerp(a.rotX, b.rotX, k),
    rotY: lerp(a.rotY, b.rotY, k),
    scale: mobile ? lerp(a.scaleM, b.scaleM, k) : lerp(a.scale, b.scale, k),
  };
}

export function cameraAt(t: number, mobile = false) {
  const [a, b, k] = sample(camKeys, t);
  const pick = (c: CamKey) => {
    if (!mobile) return { pos: c.pos, look: c.look };
    // Stable portrait camera; responsive world scale controls the screen footprint.
    return { pos: [0, 0, 14] as [number, number, number], look: [0, 0, 0] as [number, number, number] };
  };
  const A = pick(a);
  const B = pick(b);
  return {
    pos: [lerp(A.pos[0], B.pos[0], k), lerp(A.pos[1], B.pos[1], k), lerp(A.pos[2], B.pos[2], k)] as const,
    look: [lerp(A.look[0], B.look[0], k), lerp(A.look[1], B.look[1], k), lerp(A.look[2], B.look[2], k)] as const,
  };
}

/** 모션 감소 설정에서 사용하는 정지 지점: 섹션 진행도 → 대표 t */
export function restPoint(t: number) {
  const i = Math.floor(t);
  const f = t - i;
  switch (i) {
    case 0: return f < 0.6 ? 0 : 1.3;
    case 1: return f < 0.75 ? 1.3 : 2.1;
    case 2: return f < 0.26 ? 2.22 : f < 0.52 ? 2.49 : f < 0.85 ? 2.75 : 3.3;
    case 3: return f < 0.9 ? 3.3 : 4.35;
    case 4: return f < 0.75 ? 4.35 : 5.9;
    default: return 5.9;
  }
}

export { smooth };
