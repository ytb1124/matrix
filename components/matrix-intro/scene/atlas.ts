// 타일 면 텍스처를 런타임에 캔버스로 생성합니다(외부 이미지 파일 불필요).
//  - fragmentAtlas: 흩어진 정보 조각 64개 (8×8) — 그림은 docs.ts
//  - logoAtlas: MATRIX 로고를 팔레트 색으로 다시 칠한 텍스처 (8×8로 잘라 각 타일에 매핑)
import * as THREE from 'three';
import { fragments } from '../content/fragments';
import { palette } from './palette';
import { drawFragment, FONT } from './docs';
import { mulberry32 } from './math';
const logoUrl = '/matrix-logo.png';

export async function ensureFonts() {
  if (!('fonts' in document)) return;
  const sample = fragments.map((f) => f.text + f.source + f.date).join('') + '사람공간기술';
  try {
    await Promise.race([
      Promise.all([
        document.fonts.load(`600 32px ${FONT}`, sample),
        document.fonts.load(`500 20px ${FONT}`, sample),
        document.fonts.load(`700 20px ${FONT}`, sample),
        document.fonts.load(`800 20px ${FONT}`, sample),
      ]),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
  } catch {
    /* 폰트 로딩 실패 시 시스템 폰트로 그립니다 */
  }
}

export function makeFragmentAtlas(size: number) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const cell = size / 8;
  // 같은 종류의 자료도 등장 순서마다 다른 레이아웃(variant)으로 그려 64칸이 모두 다른 화면이 됩니다
  const seen: Record<string, number> = {};
  fragments.forEach((f, i) => {
    const variant = (seen[f.kind] = (seen[f.kind] ?? -1) + 1);
    drawFragment(ctx, f, variant, (i % 8) * cell, Math.floor(i / 8) * cell, cell, mulberry32(101 + i));
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function hexToRgb(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export async function makeLogoAtlas(size: number) {
  const img = new Image();
  img.src = logoUrl;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, size, size);
  const data = ctx.getImageData(0, 0, size, size);
  const ink = hexToRgb(palette.logoInk);
  const paper = hexToRgb(palette.logoPaper);
  const d = data.data;
  for (let i = 0; i < d.length; i += 4) {
    const l = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) / 255;
    let k = (l - 0.3) / 0.55;
    k = k < 0 ? 0 : k > 1 ? 1 : k;
    k = k * k * (3 - 2 * k);
    d[i] = ink[0] + (paper[0] - ink[0]) * k;
    d[i + 1] = ink[1] + (paper[1] - ink[1]) * k;
    d[i + 2] = ink[2] + (paper[2] - ink[2]) * k;
    d[i + 3] = 255;
  }
  ctx.putImageData(data, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** 8×8 아틀라스의 i번째 칸을 가리키도록 평면 지오메트리의 UV를 바꿉니다 */
export function cellUV(geo: THREE.PlaneGeometry, i: number) {
  const col = i % 8;
  const row = Math.floor(i / 8);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let k = 0; k < uv.count; k++) {
    const u = uv.getX(k);
    const v = uv.getY(k);
    uv.setXY(k, (col + u) / 8, 1 - (row + 1 - v) / 8);
  }
  uv.needsUpdate = true;
}
