// 흩어진 조각의 면에 그리는 '실제 자료' 미니어처.
// 64칸이 모두 다른 화면이 되도록, 같은 종류(kind) 안에서도 등장 순서(variant)마다 다른 레이아웃을 씁니다.
// 모든 그림은 256×256 단위 좌표계에서 그립니다(atlas.ts가 칸 크기에 맞춰 축소·확대).
// 실제 공연장·제품 화면을 재현하지 않은 일반적인 형태입니다.

import type { Fragment, FragmentKind } from '../content/fragments';

type Ctx = CanvasRenderingContext2D;
type Rng = () => number;
type Drawer = (ctx: Ctx, f: Fragment, rng: Rng) => void;

export const FONT = '"Pretendard Variable", Pretendard, "Apple SD Gothic Neo", sans-serif';
const MONO = 'Menlo, "SF Mono", Consolas, monospace';

const C = {
  paper: '#fbfaf7',
  paper2: '#f1efea',
  ink: '#23201c',
  g1: '#d2ccc1',
  g2: '#9f988c',
  g3: '#5f584f',
  signal: '#ff4f24',
  screen: '#1f2124',
  screen2: '#2b2e33',
  screenLine: '#3a3e44',
  screenText: '#e8eaed',
  screenDim: '#9aa0a8',
  blue: '#3b6fd8',
  pen: '#2c3e8f',
};

// ───────── 공통 도구 ─────────

function font(ctx: Ctx, size: number, weight = 600, mono = false) {
  ctx.font = `${weight} ${size}px ${mono ? MONO : FONT}`;
}

function text(ctx: Ctx, s: string, x: number, y: number, size: number, color: string, weight = 600, mono = false, align: CanvasTextAlign = 'left') {
  font(ctx, size, weight, mono);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
  ctx.textAlign = 'left';
}

/** 읽히지 않는 본문 — 회색 막대 줄 */
function bars(ctx: Ctx, x: number, y: number, w: number, rows: number, gap: number, rng: Rng, color = C.g1, h = 6) {
  ctx.fillStyle = color;
  for (let i = 0; i < rows; i++) {
    const lw = i === rows - 1 ? w * (0.35 + rng() * 0.3) : w * (0.75 + rng() * 0.25);
    ctx.fillRect(x, y + i * gap, lw, h);
  }
}

function rect(ctx: Ctx, x: number, y: number, w: number, h: number, fill?: string, stroke?: string, lw = 2.5) {
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.strokeRect(x, y, w, h);
  }
}

function rrect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, fill?: string, stroke?: string, lw = 2) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

function line(ctx: Ctx, pts: number[], color: string, lw = 2.5, dash?: number[]) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.setLineDash(dash ?? []);
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.stroke();
  ctx.setLineDash([]);
}

function circle(ctx: Ctx, x: number, y: number, r: number, fill?: string, stroke?: string, lw = 2) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

function arrow(ctx: Ctx, x1: number, y1: number, x2: number, y2: number, color: string, lw = 2.5) {
  line(ctx, [x1, y1, x2, y2], color, lw);
  const a = Math.atan2(y2 - y1, x2 - x1);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - 9 * Math.cos(a - 0.45), y2 - 9 * Math.sin(a - 0.45));
  ctx.lineTo(x2 - 9 * Math.cos(a + 0.45), y2 - 9 * Math.sin(a + 0.45));
  ctx.fill();
}

function paper(ctx: Ctx, bg = C.paper) {
  rect(ctx, 0, 0, 256, 256, bg);
}

function table(ctx: Ctx, x: number, y: number, cols: number[], rows: string[][], rowH: number, size: number, rng: Rng, head?: string[]) {
  const W = cols.reduce((a, b) => a + b, 0);
  let yy = y;
  if (head) {
    rect(ctx, x, yy, W, rowH, C.ink);
    let xx = x;
    head.forEach((h, i) => {
      text(ctx, h, xx + 4, yy + rowH - 6, size - 1, C.paper, 700, true);
      xx += cols[i];
    });
    yy += rowH;
  }
  rows.forEach((r, ri) => {
    if (ri % 2 === 1) rect(ctx, x, yy, W, rowH, C.paper2);
    let xx = x;
    r.forEach((cell, ci) => {
      if (cell === '■') rect(ctx, xx + 4, yy + rowH / 2 - 2, cols[ci] - 12 - rng() * 10, 5, C.g2);
      else text(ctx, cell, xx + 4, yy + rowH - 5, size, cell.includes('?') ? C.signal : C.ink, 500, true);
      xx += cols[ci];
    });
    line(ctx, [x, yy + rowH, x + W, yy + rowH], C.g1, 1);
    yy += rowH;
  });
}

function browser(ctx: Ctx, url: string, dark = false) {
  rect(ctx, 0, 0, 256, 24, dark ? '#2a2a2c' : C.paper2);
  [10, 21, 32].forEach((x) => circle(ctx, x, 12, 3.5, dark ? '#55555a' : C.g2));
  rrect(ctx, 46, 5, 200, 14, 7, dark ? '#3a3a3e' : '#ffffff');
  text(ctx, url, 54, 15.5, 8.5, dark ? '#b8b8bd' : C.g3, 500, true);
}

/** 사진 흉내 — 장면별 실루엣 */
function photo(ctx: Ctx, x: number, y: number, w: number, h: number, scene: string, rng: Rng) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.translate(x, y);
  const sx = w / 100;
  const sy = h / 100;
  ctx.scale(sx, sy);
  const bg = (a: string, b: string) => {
    const g = ctx.createLinearGradient(0, 0, 0, 100);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 100, 100);
  };
  const beam = (x0: number, w0: number, col: string) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.lineTo(x0 - w0, 100);
    ctx.lineTo(x0 + w0, 100);
    ctx.fill();
  };
  switch (scene) {
    case 'stage':
      bg('#2b2622', '#6a5340');
      [18, 50, 82].forEach((b) => beam(b, 14, 'rgba(255,214,160,0.28)'));
      rect(ctx, 8, 62, 18, 30, '#14110f');
      rect(ctx, 74, 62, 18, 30, '#14110f');
      line(ctx, [50, 52, 50, 92], '#14110f', 2);
      circle(ctx, 50, 50, 3, '#14110f');
      rect(ctx, 0, 90, 100, 10, '#1c1714');
      break;
    case 'drums':
      bg('#1d1a1f', '#3b2b2a');
      beam(50, 30, 'rgba(255,180,120,0.18)');
      circle(ctx, 50, 70, 18, '#e9e3d8', '#0e0c0c', 3);
      circle(ctx, 34, 50, 9, '#c7b9a6', '#0e0c0c', 2);
      circle(ctx, 62, 48, 9, '#c7b9a6', '#0e0c0c', 2);
      ctx.fillStyle = '#d6b45a';
      ctx.beginPath();
      ctx.ellipse(18, 36, 14, 4, -0.2, 0, Math.PI * 2);
      ctx.ellipse(82, 32, 15, 4, 0.2, 0, Math.PI * 2);
      ctx.fill();
      line(ctx, [18, 36, 18, 92], '#0e0c0c', 1.5);
      line(ctx, [82, 32, 82, 92], '#0e0c0c', 1.5);
      break;
    case 'console':
      bg('#3b3d40', '#232427');
      for (let c = 0; c < 12; c++) {
        for (let r = 0; r < 5; r++) circle(ctx, 8 + c * 7.5, 10 + r * 9, 2.2, r === 0 ? '#ff6a3d' : '#a9adb3');
        rect(ctx, 6.5 + c * 7.5, 58, 3, 32, '#121314');
        rect(ctx, 5 + c * 7.5, 62 + rng() * 22, 6, 4, '#e6e7e9');
      }
      break;
    case 'crowd':
      bg('#2a1f35', '#d0763f');
      beam(30, 20, 'rgba(120,160,255,0.25)');
      beam(70, 20, 'rgba(255,90,150,0.22)');
      for (let i = 0; i < 9; i++) circle(ctx, 6 + i * 11.5, 92, 7, '#100c10');
      line(ctx, [30, 86, 26, 64], '#100c10', 3);
      line(ctx, [72, 86, 78, 62], '#100c10', 3);
      break;
    case 'lights':
      bg('#0f1022', '#2c1b3a');
      rect(ctx, 0, 8, 100, 4, '#55565c');
      [12, 30, 48, 66, 84].forEach((x0, i) => {
        rect(ctx, x0 - 3, 12, 6, 7, '#22232a');
        beam(x0, 10 + i * 2, i % 2 ? 'rgba(80,140,255,0.35)' : 'rgba(255,80,190,0.3)');
      });
      break;
    case 'array':
      bg('#26282d', '#4a4e57');
      line(ctx, [50, 0, 50, 14], '#0f1012', 1.5);
      for (let i = 0; i < 6; i++) {
        ctx.save();
        ctx.translate(50, 16 + i * 11);
        ctx.rotate(i * 0.06);
        rect(ctx, -22, 0, 44, 10, '#141518', '#2e3036', 1);
        ctx.restore();
      }
      rect(ctx, 30, 86, 40, 14, '#141518');
      break;
    case 'amp':
      bg('#e5e0d8', '#c9c2b6');
      [[8, 30], [54, 22]].forEach(([x0, y0]) => {
        rect(ctx, x0, y0, 38, 16, '#1c1b1a');
        for (let k = 0; k < 5; k++) circle(ctx, x0 + 6 + k * 6.5, y0 + 9, 1.6, '#c9b87a');
        rect(ctx, x0, y0 + 18, 38, 46, '#2a2826');
        ctx.strokeStyle = '#4a4744';
        ctx.lineWidth = 0.8;
        for (let k = 0; k < 8; k++) line(ctx, [x0 + 3, y0 + 22 + k * 5, x0 + 35, y0 + 22 + k * 5], '#4a4744', 0.8);
      });
      break;
    default: {
      // room — 빈 공연장
      bg('#c9c2b6', '#8e8576');
      rect(ctx, 20, 18, 60, 40, '#5a5248');
      line(ctx, [0, 100, 20, 58], '#6f665a', 1.5);
      line(ctx, [100, 100, 80, 58], '#6f665a', 1.5);
      for (let i = 1; i < 5; i++) line(ctx, [20 - i * 4, 58 + i * 10, 80 + i * 4, 58 + i * 10], '#7a7164', 1);
      rect(ctx, 30, 48, 40, 10, '#3c362f');
    }
  }
  ctx.restore();
}

/** 메신저/앱 공통 말풍선 */
function bubble(ctx: Ctx, s: string, mine: boolean, y: number, mineColor: string, otherColor: string, mineText = '#ffffff', otherText = C.ink, r = 13) {
  font(ctx, 11, 500);
  const w = Math.min(190, ctx.measureText(s).width + 22);
  const x = mine ? 244 - w : 12;
  rrect(ctx, x, y, w, 26, r, mine ? mineColor : otherColor);
  text(ctx, s, x + 11, y + 17, 11, mine ? mineText : otherText, 500);
}

// ───────── 종류별 · 등장 순서별 그림 ─────────

const variants: Record<FragmentKind, Drawer[]> = {
  // 공연장 홈페이지 8장
  web: [
    // 0 대관 안내 — 히어로 이미지 + 요금표
    (ctx, f, rng) => {
      paper(ctx, '#ffffff');
      browser(ctx, 'livehall.kr/rental');
      rect(ctx, 0, 24, 256, 20, C.ink);
      text(ctx, 'LIVE HALL', 12, 38, 10, C.paper, 800);
      ['소개', '대관', '장비', '문의'].forEach((m, i) => text(ctx, m, 128 + i * 30, 38, 9, '#cfcac1', 500));
      photo(ctx, 0, 44, 256, 70, 'stage', rng);
      text(ctx, f.text, 14, 138, 17, C.ink, 750);
      table(ctx, 14, 150, [70, 80, 78], [['평일', '■', '■'], ['주말', '■', '문의?'], ['리허설', '2h', '■'], ['장비', '별도?', '■']], 18, 9, rng, ['구분', '시간', '요금']);
    },
    // 1 시설 소개 — 좌우 2단, 사진 3장 + 스펙
    (ctx, f, rng) => {
      paper(ctx, '#f7f5f0');
      browser(ctx, 'stage-mangwon.com/about');
      text(ctx, f.text, 14, 48, 15, C.ink, 800);
      photo(ctx, 14, 58, 130, 86, 'room', rng);
      photo(ctx, 150, 58, 92, 41, 'stage', rng);
      photo(ctx, 150, 103, 92, 41, 'amp', rng);
      [['수용', '120석?'], ['무대', '6×4m'], ['층고', '3.2m'], ['전원', '30A?']].forEach(([k, v], i) => {
        text(ctx, k, 14 + (i % 2) * 118, 172 + Math.floor(i / 2) * 30, 9, C.g3, 600);
        text(ctx, v, 14 + (i % 2) * 118, 188 + Math.floor(i / 2) * 30, 14, v.includes('?') ? C.signal : C.ink, 750);
      });
    },
    // 2 공지사항 — 게시판 목록
    (ctx, f) => {
      paper(ctx, '#ffffff');
      browser(ctx, 'clubsangsu.co.kr/notice');
      text(ctx, f.text, 14, 50, 15, C.ink, 800);
      const rows = ['[공지] 9월 대관 일정', '장비 교체 안내', '[필독] 반입 시간 변경', '연말 대관 문의', '음향 콘솔 점검', '대관료 조정 안내', '주차 관련 공지'];
      rows.forEach((r, i) => {
        const y = 62 + i * 25;
        line(ctx, [14, y, 242, y], C.g1, 1);
        text(ctx, String(312 - i), 16, y + 17, 8, C.g3, 500, true);
        text(ctx, r, 46, y + 17, 10, i === 2 ? C.signal : C.ink, i === 0 ? 700 : 500);
        text(ctx, `22.0${(i % 8) + 1}`, 240, y + 17, 8, C.g3, 500, true, 'right');
      });
    },
    // 3 대관료 · 문의 바람 — 가격 카드 3개, 가격은 '문의'
    (ctx, f) => {
      paper(ctx, '#11151c');
      browser(ctx, 'hapjeong-live.kr/price', true);
      text(ctx, f.text, 14, 52, 15, '#ffffff', 800);
      ['평일', '주말', '종일'].forEach((k, i) => {
        const x = 14 + i * 78;
        rrect(ctx, x, 66, 70, 120, 8, i === 1 ? '#ff4f24' : '#1f2630');
        text(ctx, k, x + 10, 88, 11, '#ffffff', 700);
        text(ctx, '문의', x + 10, 126, 20, '#ffffff', 800);
        text(ctx, '₩ ?', x + 10, 146, 10, i === 1 ? '#ffe2d6' : '#8a96a8', 600, true);
        bars(ctx, x + 10, 158, 50, 2, 10, () => 0.5, i === 1 ? 'rgba(255,255,255,0.5)' : '#3a4452', 4);
      });
      rrect(ctx, 14, 200, 228, 30, 15, '#ffffff');
      text(ctx, '카카오톡 채널로 문의하기', 128, 220, 11, '#11151c', 700, false, 'center');
    },
    // 4 보유 장비 — 제품 카드 그리드
    (ctx, f, rng) => {
      paper(ctx, '#ffffff');
      browser(ctx, 'venue-hongdae.kr/equipment');
      text(ctx, f.text, 14, 48, 14, C.ink, 800);
      const items = ['CONSOLE', 'MAIN', 'SUB', 'WEDGE', 'MIC', 'DI'];
      items.forEach((it, i) => {
        const x = 14 + (i % 3) * 78;
        const y = 60 + Math.floor(i / 3) * 92;
        rect(ctx, x, y, 70, 84, C.paper2);
        photo(ctx, x + 6, y + 6, 58, 44, ['console', 'array', 'amp', 'amp', 'drums', 'amp'][i], rng);
        text(ctx, it, x + 6, y + 64, 9, C.ink, 700, true);
        text(ctx, i === 2 ? '수량 ?' : `× ${1 + Math.floor(rng() * 6)}`, x + 6, y + 78, 8, i === 2 ? C.signal : C.g3, 600, true);
      });
    },
    // 5 FAQ — 아코디언
    (ctx, f, rng) => {
      paper(ctx, '#fbf8f2');
      browser(ctx, 'livehall.kr/faq');
      text(ctx, f.text, 14, 50, 15, C.ink, 800);
      ['Q. 개인 장비 반입 가능한가요?', 'Q. 리허설은 몇 시간인가요?', 'Q. 음향 엔지니어가 있나요?', 'Q. 대관 취소 규정은?', 'Q. 주차 가능한가요?'].forEach((q, i) => {
        const y = 62 + i * 36 + (i > 1 ? 30 : 0);
        rrect(ctx, 14, y, 228, 30, 6, '#ffffff', C.g1, 1);
        text(ctx, q, 24, y + 19, 10, C.ink, 600);
        text(ctx, i === 1 ? '−' : '+', 232, y + 20, 13, C.g3, 600, false, 'right');
        if (i === 1) bars(ctx, 24, y + 38, 200, 2, 11, rng);
      });
    },
    // 6 반입구 안내 — 지도 + 경로
    (ctx, f) => {
      paper(ctx, '#ffffff');
      browser(ctx, 'clubmangwon.kr/location');
      rect(ctx, 0, 24, 256, 150, '#eae6dc');
      for (let i = 0; i < 6; i++) line(ctx, [0, 40 + i * 28, 256, 30 + i * 30], '#ffffff', 7);
      line(ctx, [70, 24, 110, 174], '#ffffff', 10);
      line(ctx, [190, 24, 170, 174], '#f3d27a', 9);
      rect(ctx, 120, 80, 40, 30, '#cfc6b4');
      line(ctx, [40, 160, 100, 120, 140, 110], C.signal, 3, [6, 5]);
      circle(ctx, 140, 100, 9, C.signal);
      circle(ctx, 140, 100, 3.5, '#ffffff');
      text(ctx, f.text, 14, 198, 14, C.ink, 800);
      text(ctx, '반입구 폭 1.2m? · 엘리베이터 없음', 14, 216, 9, C.g3, 500);
      text(ctx, '하역 가능 시간 문의', 14, 232, 9, C.signal, 600);
    },
    // 7 갤러리 — 메이슨리 사진
    (ctx, _f, rng) => {
      paper(ctx, '#0e0e10');
      browser(ctx, 'livehall.kr/gallery', true);
      const scenes = ['crowd', 'lights', 'stage', 'drums', 'array', 'console'];
      const cells = [[6, 30, 120, 90], [130, 30, 120, 56], [130, 90, 120, 72], [6, 124, 120, 64], [6, 192, 120, 58], [130, 166, 120, 84]];
      cells.forEach(([x, y, w, h], i) => photo(ctx, x, y, w, h, scenes[i], rng));
    },
  ],

  // 도면 4장
  plan: [
    // 0 평면도
    (ctx, f, rng) => {
      paper(ctx, '#f7f8fa');
      for (let i = 0; i <= 256; i += 16) {
        line(ctx, [i, 0, i, 256], 'rgba(59,111,216,0.2)', 1.2);
        line(ctx, [0, i, 256, i], 'rgba(59,111,216,0.2)', 1.2);
      }
      rect(ctx, 30, 40, 196, 160, undefined, C.ink, 9);
      rect(ctx, 30, 40, 196, 54, 'rgba(35,32,28,0.08)');
      rect(ctx, 52, 48, 152, 38, undefined, C.ink, 1.5);
      text(ctx, 'STAGE', 128, 72, 11, C.ink, 700, true, 'center');
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(200, 200, 22, Math.PI, Math.PI * 1.5);
      ctx.stroke();
      for (let r = 0; r < 4; r++) for (let c = 0; c < 9; c++) rect(ctx, 50 + c * 18, 110 + r * 18, 11, 9, undefined, C.g3, 1);
      line(ctx, [30, 222, 226, 222], C.blue, 1);
      line(ctx, [30, 216, 30, 228], C.blue, 1);
      line(ctx, [226, 216, 226, 228], C.blue, 1);
      text(ctx, String(Math.round(8000 + rng() * 2000)), 128, 238, 10, C.blue, 600, true, 'center');
      text(ctx, f.text, 14, 26, 13, C.ink, 700);
    },
    // 1 무대 단면도 — 청사진
    (ctx, f) => {
      paper(ctx, '#1d3b6e');
      for (let i = 0; i <= 256; i += 12) line(ctx, [i, 0, i, 256], 'rgba(255,255,255,0.07)', 1);
      text(ctx, f.text, 14, 26, 13, '#ffffff', 700);
      const W = '#e8f0ff';
      line(ctx, [16, 200, 240, 200], W, 3);
      rect(ctx, 30, 160, 120, 40, undefined, W, 2);
      line(ctx, [16, 60, 240, 60], W, 2);
      line(ctx, [40, 60, 40, 80, 140, 80, 140, 60], W, 1.5);
      rect(ctx, 44, 66, 10, 14, W);
      rect(ctx, 124, 66, 10, 14, W);
      line(ctx, [160, 200, 240, 150], W, 2);
      for (let i = 0; i < 5; i++) rect(ctx, 168 + i * 15, 188 - i * 9, 8, 8, undefined, W, 1);
      line(ctx, [22, 80, 22, 200], '#ffd27a', 1, [4, 3]);
      text(ctx, 'H 3200?', 26, 140, 9, '#ffd27a', 600, true);
      text(ctx, '+900', 34, 156, 9, W, 600, true);
      text(ctx, 'SECTION A-A’', 240, 240, 9, W, 700, true, 'right');
    },
    // 2 객석 배치도 — 곡선 객석
    (ctx, f) => {
      paper(ctx, '#ffffff');
      text(ctx, f.text, 14, 26, 13, C.ink, 700);
      rrect(ctx, 68, 36, 120, 26, 4, C.ink);
      text(ctx, 'STAGE', 128, 54, 10, '#ffffff', 700, true, 'center');
      for (let r = 0; r < 7; r++) {
        const rad = 50 + r * 22;
        const n = 6 + r * 2;
        for (let k = 0; k < n; k++) {
          const a = Math.PI * 0.18 + (Math.PI * 0.64 * k) / (n - 1);
          const x = 128 + Math.cos(a) * rad;
          const y = 50 + Math.sin(a) * rad;
          rect(ctx, x - 4, y - 3, 8, 6, r === 3 && k > 4 && k < 8 ? C.signal : C.g2);
        }
      }
      text(ctx, '좌석 수 ?  /  스탠딩 시 ?', 128, 246, 9, C.g3, 600, false, 'center');
    },
    // 3 로드인 동선 — 복도와 화살표
    (ctx, f) => {
      paper(ctx, '#f4f1e8');
      text(ctx, f.text, 14, 26, 13, C.ink, 700);
      ctx.fillStyle = '#d9d2c3';
      ctx.fillRect(14, 40, 228, 200);
      rect(ctx, 30, 56, 80, 70, '#ffffff', C.ink, 3);
      text(ctx, '무대', 70, 96, 11, C.ink, 700, false, 'center');
      rect(ctx, 150, 56, 76, 40, '#ffffff', C.ink, 3);
      text(ctx, '대기실', 188, 81, 10, C.ink, 600, false, 'center');
      rect(ctx, 30, 150, 196, 30, '#ffffff', C.ink, 3);
      text(ctx, '복도 1.1m', 128, 170, 9, C.g3, 600, false, 'center');
      rect(ctx, 196, 196, 30, 36, '#ffffff', C.ink, 3);
      text(ctx, 'EV?', 211, 218, 8, C.signal, 700, true, 'center');
      ctx.setLineDash([]);
      arrow(ctx, 40, 230, 40, 168, C.signal, 3);
      arrow(ctx, 44, 164, 180, 164, C.signal, 3);
      arrow(ctx, 70, 160, 70, 132, C.signal, 3);
      text(ctx, '계단 12단', 46, 214, 9, C.signal, 700);
    },
  ],

  // 회로·계통 3장
  circuit: [
    // 0 전원 계통도 — 단선 결선도
    (ctx, f) => {
      paper(ctx, '#ffffff');
      text(ctx, f.text, 14, 26, 13, C.ink, 750);
      line(ctx, [128, 40, 128, 70], C.ink, 3);
      rect(ctx, 104, 70, 48, 26, '#ffffff', C.ink, 2);
      text(ctx, 'MAIN', 128, 88, 9, C.ink, 700, true, 'center');
      line(ctx, [36, 120, 220, 120], C.ink, 4);
      line(ctx, [128, 96, 128, 120], C.ink, 3);
      ['조명', '음향', '무대', '객석', '예비'].forEach((n, i) => {
        const x = 36 + i * 46;
        line(ctx, [x, 120, x, 150], C.ink, 2.5);
        ctx.beginPath();
        ctx.arc(x, 158, 6, 0, Math.PI * 2);
        ctx.strokeStyle = C.ink;
        ctx.stroke();
        line(ctx, [x, 164, x, 190], C.ink, 2.5);
        rect(ctx, x - 18, 190, 36, 22, i === 1 ? '#fff0eb' : '#ffffff', i === 1 ? C.signal : C.ink, 1.8);
        text(ctx, n, x, 205, 9, C.ink, 700, false, 'center');
        text(ctx, i === 1 ? '?A' : `${20 + i * 5}A`, x, 228, 8, i === 1 ? C.signal : C.g3, 600, true, 'center');
      });
    },
    // 1 신호 흐름도 — 박스와 연결선
    (ctx, f, rng) => {
      paper(ctx);
      text(ctx, f.text, 14, 26, 13, C.ink, 750, true);
      line(ctx, [14, 34, 242, 34], C.ink, 1);
      const box = (x: number, y: number, w: number, label: string) => {
        rect(ctx, x, y, w, 26, '#ffffff', C.ink, 1.5);
        text(ctx, label, x + w / 2, y + 17, 9, C.ink, 700, true, 'center');
      };
      box(18, 54, 70, 'STAGE BOX');
      box(166, 54, 72, 'FOH');
      box(18, 186, 70, 'MON');
      box(166, 186, 72, 'AMP RACK');
      line(ctx, [88, 67, 166, 67], C.ink);
      line(ctx, [53, 80, 53, 186], C.ink);
      line(ctx, [202, 80, 202, 186], C.ink);
      const zx = 110;
      line(ctx, [53, 130, zx - 6, 130, zx, 122, zx + 8, 138, zx + 16, 122, zx + 24, 138, zx + 30, 130, 150, 130], C.ink);
      ctx.beginPath();
      ctx.moveTo(150, 116);
      ctx.lineTo(150, 144);
      ctx.lineTo(176, 130);
      ctx.closePath();
      ctx.stroke();
      line(ctx, [176, 130, 202, 130], C.ink);
      [[53, 130], [202, 130], [53, 67]].forEach(([x, y]) => circle(ctx, x, y, 3, C.ink));
      text(ctx, `XLR 1–${16 + Math.floor(rng() * 16)}`, 96, 60, 8, C.g3, 500, true);
      text(ctx, 'AES? ANALOG?', 96, 232, 9, C.signal, 600, true);
    },
    // 2 전원 분배기 — 패널 정면도
    (ctx, f) => {
      paper(ctx, '#e9e6df');
      text(ctx, f.text, 14, 26, 13, C.ink, 750, true);
      rrect(ctx, 14, 38, 228, 200, 6, '#3a3d42');
      for (let r = 0; r < 2; r++)
        for (let c = 0; c < 6; c++) {
          const x = 30 + c * 34;
          const y = 58 + r * 56;
          circle(ctx, x + 10, y + 16, 13, '#1d1f22', '#6b7078', 2);
          circle(ctx, x + 6, y + 14, 2, '#6b7078');
          circle(ctx, x + 14, y + 14, 2, '#6b7078');
          text(ctx, `${r * 6 + c + 1}`, x + 10, y + 42, 8, '#c9ccd1', 600, true, 'center');
        }
      for (let c = 0; c < 6; c++) rect(ctx, 32 + c * 34, 180, 14, 26, c === 3 ? '#ff4f24' : '#d7dade');
      text(ctx, 'CH4 차단기 표시 없음', 30, 226, 9, '#ffb59c', 700);
    },
  ],

  // 뮬 7장
  mule: [
    // 0 대관 게시글 — 사진 2장 + 본문
    (ctx, f, rng) => {
      paper(ctx, '#ffffff');
      rect(ctx, 0, 0, 256, 30, '#3a3a3a');
      text(ctx, '뮬', 12, 21, 14, '#ffffff', 800);
      text(ctx, '공연장 · 연습실', 38, 20, 10, '#d6d6d6', 500);
      text(ctx, f.text, 12, 52, 13, C.ink, 700);
      text(ctx, `작성자 hall_${Math.floor(rng() * 900 + 100)} · 조회 ${Math.floor(rng() * 900 + 50)}`, 12, 66, 8, C.g3, 500);
      photo(ctx, 12, 78, 112, 76, 'stage', rng);
      photo(ctx, 130, 78, 114, 76, 'room', rng);
      bars(ctx, 12, 166, 230, 5, 13, rng);
      text(ctx, '대관료는 쪽지로…', 12, 240, 10, C.signal, 600);
    },
    // 1 장비 사진 — 큰 사진 하나
    (ctx, f, rng) => {
      paper(ctx, '#ffffff');
      rect(ctx, 0, 0, 256, 30, '#3a3a3a');
      text(ctx, '뮬', 12, 21, 14, '#ffffff', 800);
      text(ctx, '장비 · 자유게시판', 38, 20, 10, '#d6d6d6', 500);
      ['amp', 'array', 'drums', 'room'].forEach((sc, i) => photo(ctx, (i % 2) * 129, 30 + Math.floor(i / 2) * 76, 127, 74, sc, rng));
      text(ctx, f.text, 12, 202, 13, C.ink, 700);
      text(ctx, '모델명은 사진으로 확인해 주세요 ㅎㅎ', 12, 220, 9, C.g3, 500);
      text(ctx, '♥ 12   💬 4', 12, 242, 10, C.g3, 600);
    },
    // 2 질문 — 댓글 스레드
    (ctx, f, rng) => {
      paper(ctx, '#ffffff');
      rect(ctx, 0, 0, 256, 30, '#3a3a3a');
      text(ctx, '뮬', 12, 21, 14, '#ffffff', 800);
      text(ctx, '질문 · 답변', 38, 20, 10, '#d6d6d6', 500);
      rrect(ctx, 12, 40, 50, 18, 9, '#e8f0ff');
      text(ctx, 'Q&A', 37, 53, 9, C.blue, 700, false, 'center');
      text(ctx, f.text, 12, 80, 14, C.ink, 700);
      bars(ctx, 12, 92, 220, 2, 12, rng);
      ['저번에 갔을 땐 3대였어요', '4대인데 하나 고장?', '공연장에 직접 물어보세요', '↳ 답이 없어서요 ㅠ'].forEach((c, i) => {
        const y = 130 + i * 30;
        line(ctx, [12, y - 6, 244, y - 6], C.g1, 1);
        circle(ctx, 22, y + 8, 7, C.g1);
        text(ctx, c, 36, y + 12, 10, i === 1 ? C.signal : C.ink, 500);
      });
    },
    // 3 게시판 목록 — 행이 많은 리스트
    (ctx, f) => {
      paper(ctx, '#ffffff');
      rect(ctx, 0, 0, 256, 30, '#3a3a3a');
      text(ctx, '뮬', 12, 21, 14, '#ffffff', 800);
      text(ctx, '공연장 게시판', 38, 20, 10, '#d6d6d6', 500);
      const rows = ['홍대 클럽 대관 가능한 곳?', f.text, '합정 공연장 음향 어떤가요', '상수 소극장 후기', '망원 연습실 겸 공연장', '모니터 믹스 따로 되나요', '드럼 셸만 있는 곳', '대관료 시세 질문'];
      rows.forEach((r, i) => {
        const y = 36 + i * 27;
        if (i === 1) rect(ctx, 0, y, 256, 27, '#fff3ee');
        text(ctx, r, 12, y + 18, 10, i === 1 ? C.signal : C.ink, i === 1 ? 700 : 500);
        text(ctx, `[${Math.floor(i * 3 + 2)}]`, 244, y + 18, 8, C.g3, 500, true, 'right');
        line(ctx, [0, y + 27, 256, y + 27], C.g1, 1);
      });
    },
    // 4 백라인 대여 — 매물 그리드
    (ctx, f, rng) => {
      paper(ctx, '#f6f6f6');
      rect(ctx, 0, 0, 256, 30, '#3a3a3a');
      text(ctx, '뮬', 12, 21, 14, '#ffffff', 800);
      text(ctx, '악기 · 장비 거래', 38, 20, 10, '#d6d6d6', 500);
      text(ctx, f.text, 12, 50, 12, C.ink, 700);
      [['amp', '앰프 헤드', '₩?'], ['drums', '드럼 세트', '협의'], ['array', '스피커', '₩?'], ['console', '믹서', '판매완료']].forEach(([s, n, p], i) => {
        const x = 12 + (i % 2) * 120;
        const y = 60 + Math.floor(i / 2) * 96;
        rect(ctx, x, y, 112, 88, '#ffffff');
        photo(ctx, x, y, 112, 56, s, rng);
        text(ctx, n, x + 6, y + 70, 9, C.ink, 600);
        text(ctx, p, x + 6, y + 83, 9, p.includes('?') ? C.signal : C.g3, 700);
      });
    },
    // 5 구인 글 — 조건 표
    (ctx, f, rng) => {
      paper(ctx, '#ffffff');
      rect(ctx, 0, 0, 256, 30, '#3a3a3a');
      text(ctx, '뮬', 12, 21, 14, '#ffffff', 800);
      text(ctx, '구인 · 구직', 38, 20, 10, '#d6d6d6', 500);
      rrect(ctx, 12, 40, 44, 18, 9, '#ffe9e2');
      text(ctx, '구인', 34, 53, 9, C.signal, 700, false, 'center');
      text(ctx, f.text, 64, 54, 12, C.ink, 700);
      table(ctx, 12, 72, [70, 162], [['일시', '토 18:00'], ['장소', '홍대 ○○홀'], ['역할', 'FOH / 모니터?'], ['콘솔', '현장 확인'], ['페이', '협의']], 22, 9, rng);
      bars(ctx, 12, 196, 230, 3, 13, rng);
    },
    // 6 공연장 후기 — 별점
    (ctx, f, rng) => {
      paper(ctx, '#fffdf8');
      rect(ctx, 0, 0, 256, 30, '#3a3a3a');
      text(ctx, '뮬', 12, 21, 14, '#ffffff', 800);
      text(ctx, '후기', 38, 20, 10, '#d6d6d6', 500);
      text(ctx, f.text, 12, 54, 14, C.ink, 700);
      [['음향', 4], ['모니터', 2], ['조명', 3], ['친절', 5]].forEach(([k, n], i) => {
        const y = 74 + i * 24;
        text(ctx, k as string, 12, y + 12, 10, C.g3, 600);
        for (let s = 0; s < 5; s++) text(ctx, '★', 70 + s * 16, y + 13, 13, s < (n as number) ? '#f0a020' : C.g1, 600);
      });
      bars(ctx, 12, 182, 230, 4, 13, rng);
      text(ctx, '※ 개인 의견입니다', 12, 248, 8, C.g3, 500);
    },
  ],

  // SNS 6장
  sns: [
    (ctx, f, rng) => snsPost(ctx, f, rng, 'drums', '#ffffff'),
    (ctx, f, rng) => snsPost(ctx, f, rng, 'console', '#ffffff'),
    (ctx, _f, rng) => snsGrid(ctx, rng),
    (ctx, f, rng) => snsPost(ctx, f, rng, 'lights', '#000000'),
    (ctx, f, rng) => snsPost(ctx, f, rng, 'array', '#ffffff'),
    // 5 스토리 — 공지 포스터
    (ctx, f) => {
      const g = ctx.createLinearGradient(0, 0, 256, 256);
      g.addColorStop(0, '#ff4f24');
      g.addColorStop(1, '#7b1fa2');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 256);
      [0, 1, 2, 3].forEach((i) => rect(ctx, 8 + i * 61, 8, 57, 3, i < 2 ? '#ffffff' : 'rgba(255,255,255,0.4)'));
      circle(ctx, 22, 28, 9, '#ffffff');
      text(ctx, 'livehall_official · 3시간', 36, 32, 9, '#ffffff', 600);
      text(ctx, 'SOLD OUT', 128, 110, 30, '#ffffff', 900, false, 'center');
      text(ctx, f.text, 128, 140, 14, '#ffffff', 700, false, 'center');
      text(ctx, '다음 달 일정은 DM 주세요', 128, 164, 10, 'rgba(255,255,255,0.85)', 500, false, 'center');
      rrect(ctx, 14, 222, 196, 24, 12, undefined, 'rgba(255,255,255,0.8)', 1.5);
      text(ctx, '메시지 보내기', 26, 238, 9, '#ffffff', 500);
    },
  ],

  // 테크니컬 라이더 3장
  rider: [
    (ctx, f, rng) => {
      paper(ctx, '#e7e4de');
      rect(ctx, 22, 12, 212, 244, '#ffffff', C.g1, 1);
      text(ctx, f.text, 36, 44, 16, C.ink, 800);
      line(ctx, [36, 54, 220, 54], C.ink, 2);
      ['1. PA SYSTEM', '2. MONITORS', '3. BACKLINE'].forEach((h, s) => {
        text(ctx, h, 36, 78 + s * 56, 10, C.ink, 700, true);
        bars(ctx, 36, 86 + s * 56, 180, 3, 10, rng, C.g1, 4);
      });
      rect(ctx, 182, 18, 46, 16, C.signal);
      text(ctx, 'p.2', 205, 30, 9, '#ffffff', 700, true, 'center');
    },
    // 1 호스피탈리티 — 체크리스트
    (ctx, f) => {
      paper(ctx, '#f3efe6');
      rect(ctx, 16, 10, 224, 240, '#ffffff');
      text(ctx, f.text, 30, 40, 14, C.ink, 800, true);
      ['생수 24병', '수건 6장', '대기실 거울', '전원 멀티탭 4구', '주차 1대', '케이터링 협의'].forEach((it, i) => {
        const y = 60 + i * 28;
        rect(ctx, 30, y, 14, 14, undefined, C.ink, 1.5);
        if (i % 2 === 0) line(ctx, [32, y + 7, 36, y + 12, 43, y + 2], C.blue, 2);
        text(ctx, it, 54, y + 12, 11, C.ink, 500);
        if (i === 3) text(ctx, '?', 210, y + 12, 12, C.signal, 800);
      });
      text(ctx, 'PDF p.6', 226, 26, 8, C.g3, 600, true, 'right');
    },
    // 2 개정판 — 빨간 수정 표시
    (ctx, f, rng) => {
      paper(ctx, '#ffffff');
      text(ctx, f.text, 14, 30, 14, C.ink, 800);
      text(ctx, 'rev.3 (2022) → rev.4 ?', 14, 48, 9, C.g3, 600, true);
      for (let i = 0; i < 9; i++) {
        const y = 64 + i * 19;
        bars(ctx, 14, y, 220, 1, 0, rng, C.g1, 6);
        if (i === 2 || i === 6) line(ctx, [14, y + 3, 180, y + 3], C.signal, 2);
      }
      ctx.strokeStyle = C.signal;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(170, 150, 60, 22, -0.08, 0, Math.PI * 2);
      ctx.stroke();
      text(ctx, '모니터 4→6?', 128, 238, 14, C.signal, 700);
    },
  ],

  // 입력 리스트 류 3장
  io: [
    (ctx, f, rng) => {
      paper(ctx);
      text(ctx, f.text, 12, 24, 13, C.ink, 800, true);
      const names = ['KICK IN', 'KICK OUT', 'SNARE', 'HH', 'TOM 1', 'TOM 2', 'OH L', 'OH R', 'BASS DI', 'GTR 1', 'KEY L'];
      const mics = ['β91', 'D6', 'SM57', 'C451', 'e604', 'e604', 'KM184', 'KM184', 'DI', 'SM57', 'DI'];
      table(ctx, 8, 34, [26, 104, 70, 30], names.map((n, i) => [String(i + 1).padStart(2, '0'), n, mics[i], i % 4 === 2 ? '?' : 'S']), 19.5, 9, rng, ['CH', 'SOURCE', 'MIC/DI', 'ST']);
    },
    // 1 패치 시트 — 스테이지박스 그리드
    (ctx, f) => {
      paper(ctx, '#f6f4ef');
      text(ctx, f.text, 12, 24, 13, C.ink, 800, true);
      text(ctx, 'STAGE BOX A → FOH', 12, 40, 8, C.g3, 600, true);
      for (let r = 0; r < 4; r++)
        for (let c = 0; c < 8; c++) {
          const n = r * 8 + c + 1;
          const x = 12 + c * 29;
          const y = 52 + r * 46;
          circle(ctx, x + 13, y + 14, 11, '#ffffff', C.ink, 2);
          [[-4, -3], [4, -3], [0, 4]].forEach(([dx, dy]) => circle(ctx, x + 13 + dx, y + 14 + dy, 1.6, C.ink));
          text(ctx, String(n), x + 13, y + 38, 8, n === 13 || n === 22 ? C.signal : C.ink, 700, true, 'center');
        }
      text(ctx, '13, 22번 불량?', 12, 246, 9, C.signal, 700);
    },
    // 2 모니터 믹스 매트릭스
    (ctx, f) => {
      paper(ctx);
      text(ctx, f.text, 12, 24, 13, C.ink, 800, true);
      const ins = ['KICK', 'SN', 'BASS', 'GTR', 'KEY', 'VOX1', 'VOX2', 'CLICK'];
      const outs = ['M1', 'M2', 'M3', 'M4', 'IEM'];
      outs.forEach((o, j) => text(ctx, o, 92 + j * 32, 46, 9, C.ink, 700, true, 'center'));
      ins.forEach((n, i) => {
        const y = 56 + i * 24;
        text(ctx, n, 12, y + 15, 9, C.ink, 600, true);
        outs.forEach((_o, j) => {
          const on = (i * 7 + j * 3) % 5 < 2;
          const q = i === 7 && j === 4;
          rect(ctx, 82 + j * 32, y + 3, 20, 16, q ? '#fff0eb' : on ? C.ink : '#ffffff', q ? C.signal : C.g2, 1.5);
          if (q) text(ctx, '?', 92 + j * 32, y + 16, 10, C.signal, 800, true, 'center');
        });
      });
    },
  ],

  // 플랏 3장
  plot: [
    (ctx, f) => {
      paper(ctx);
      text(ctx, f.text, 12, 24, 13, C.ink, 800, true);
      rect(ctx, 14, 36, 228, 180, undefined, C.ink, 2);
      rect(ctx, 88, 46, 80, 54, C.g1, C.ink, 1.5);
      text(ctx, 'DR', 128, 78, 11, C.ink, 800, true, 'center');
      rect(ctx, 24, 62, 34, 22, '#ffffff', C.ink, 1.5);
      text(ctx, 'GT', 41, 77, 9, C.ink, 700, true, 'center');
      rect(ctx, 198, 62, 34, 22, '#ffffff', C.ink, 1.5);
      text(ctx, 'BS', 215, 77, 9, C.ink, 700, true, 'center');
      ([[60, 130, '9'], [128, 140, '12'], [196, 130, '10'], [128, 112, '3']] as [number, number, string][]).forEach(([x, y, n]) => {
        circle(ctx, x, y, 8, undefined, C.ink, 1.5);
        text(ctx, n, x, y + 3, 8, C.ink, 700, true, 'center');
      });
      [60, 128, 196].forEach((x) => {
        ctx.beginPath();
        ctx.moveTo(x - 14, 196);
        ctx.lineTo(x + 14, 196);
        ctx.lineTo(x + 9, 184);
        ctx.lineTo(x - 9, 184);
        ctx.closePath();
        ctx.fillStyle = C.ink;
        ctx.fill();
      });
      text(ctx, '▼ AUDIENCE', 128, 240, 10, C.g3, 700, true, 'center');
    },
    // 1 손으로 고친 플랏 — 키보드·관악, 손글씨 주석
    (ctx, f) => {
      paper(ctx, '#fffef9');
      text(ctx, f.text, 12, 24, 13, C.ink, 800, true);
      rect(ctx, 14, 36, 228, 170, undefined, C.g2, 1.5);
      rect(ctx, 30, 50, 70, 24, '#ffffff', C.ink, 1.5);
      text(ctx, 'KEYS', 65, 66, 9, C.ink, 700, true, 'center');
      rect(ctx, 150, 46, 76, 46, C.g1, C.ink, 1.5);
      text(ctx, 'DR', 188, 74, 10, C.ink, 800, true, 'center');
      circle(ctx, 70, 140, 9, undefined, C.ink, 1.5);
      circle(ctx, 128, 150, 9, undefined, C.ink, 1.5);
      circle(ctx, 186, 140, 9, undefined, C.ink, 1.5);
      text(ctx, 'SAX', 70, 166, 8, C.ink, 700, true, 'center');
      text(ctx, 'VOX', 128, 176, 8, C.ink, 700, true, 'center');
      text(ctx, 'TP', 186, 166, 8, C.ink, 700, true, 'center');
      ctx.save();
      ctx.translate(30, 110);
      ctx.rotate(-0.08);
      text(ctx, '여기 콘센트 있나?', 0, 0, 12, C.pen, 600);
      ctx.restore();
      arrow(ctx, 120, 108, 150, 90, C.pen, 2);
      line(ctx, [40, 196, 216, 196], C.signal, 2, [5, 4]);
      text(ctx, '무대 앞선 → 실측 필요', 128, 234, 10, C.signal, 700, false, 'center');
    },
    // 2 조명 플랏 — 트러스와 기구 심볼
    (ctx, f) => {
      paper(ctx, '#121418');
      text(ctx, f.text, 12, 24, 13, '#ffffff', 800, true);
      [56, 120, 184].forEach((y, r) => {
        line(ctx, [20, y, 236, y], '#6b7078', 4);
        for (let k = 0; k < 6; k++) {
          const x = 34 + k * 38;
          if (r === 1 && k % 2) {
            circle(ctx, x, y + 12, 8, '#2b2e33', '#ffd27a', 2);
          } else {
            ctx.fillStyle = r === 2 ? '#7ab8ff' : '#ffffff';
            ctx.beginPath();
            ctx.moveTo(x - 7, y + 4);
            ctx.lineTo(x + 7, y + 4);
            ctx.lineTo(x + 4, y + 20);
            ctx.lineTo(x - 4, y + 20);
            ctx.fill();
          }
          text(ctx, String(r * 6 + k + 1), x, y - 6, 7, '#9aa0a8', 600, true, 'center');
        }
      });
      text(ctx, 'DMX 주소 ?', 12, 238, 10, '#ff7a4a', 700, true);
      text(ctx, 'LX 1·2·3', 244, 238, 9, '#9aa0a8', 600, true, 'right');
    },
  ],

  // 장비 3장
  gear: [
    (ctx, f, rng) => {
      paper(ctx);
      text(ctx, f.text, 12, 24, 13, C.ink, 800, true);
      table(ctx, 8, 34, [80, 110, 40], [['CONSOLE', '■', '1'], ['MAIN L/R', '■', '2'], ['SUB', '■', '2?'], ['WEDGE', '■', '4'], ['MIC', '■', '12'], ['DI', '■', '4'], ['STAND', '■', '10'], ['AMP', '■', '?'], ['DRUM', '■', '1'], ['CABLE', '■', '∞']], 20.5, 9, rng, ['ITEM', 'MODEL', 'QTY']);
    },
    // 1 백라인 — 장비 그림과 메모
    (ctx, f, rng) => {
      paper(ctx, '#f4f2ec');
      text(ctx, f.text, 12, 24, 13, C.ink, 800, true);
      photo(ctx, 12, 34, 232, 110, 'amp', rng);
      [['GT AMP', '2'], ['BASS AMP', '1'], ['DRUM SHELL', '1'], ['CYMBAL', '본인 지참?'], ['KEY STAND', '1']].forEach(([k, v], i) => {
        const y = 160 + i * 18;
        text(ctx, k, 12, y, 10, C.ink, 700, true);
        text(ctx, v, 244, y, 10, v.includes('?') ? C.signal : C.ink, 700, false, 'right');
        line(ctx, [12, y + 5, 244, y + 5], C.g1, 1, [2, 3]);
      });
    },
    // 2 마이크 리스트 — 아이콘 그리드
    (ctx, f) => {
      paper(ctx);
      text(ctx, f.text, 12, 24, 13, C.ink, 800, true);
      const mics: [string, string][] = [['SM58', '6'], ['SM57', '4'], ['β52', '1'], ['e604', '3'], ['C414', '?'], ['KM184', '2'], ['MD421', '2'], ['DI', '4'], ['β91', '1']];
      mics.forEach(([m, q], i) => {
        const x = 14 + (i % 3) * 80;
        const y = 38 + Math.floor(i / 3) * 70;
        rrect(ctx, x, y, 72, 62, 6, '#ffffff', C.g1, 1.5);
        if (m === 'DI') rect(ctx, x + 24, y + 10, 24, 18, C.ink);
        else {
          circle(ctx, x + 36, y + 14, 8, C.ink);
          rect(ctx, x + 32, y + 20, 8, 14, '#55504a');
        }
        text(ctx, m, x + 36, y + 46, 9, C.ink, 700, true, 'center');
        text(ctx, `× ${q}`, x + 36, y + 58, 8, q === '?' ? C.signal : C.g3, 700, true, 'center');
      });
    },
  ],

  // 시뮬레이션 3장
  sim: [
    // 0 SPL 지도(평면)
    (ctx, f, rng) => {
      paper(ctx, C.screen);
      rect(ctx, 0, 0, 256, 20, C.screen2);
      ['File', 'View', 'Calc'].forEach((m, i) => text(ctx, m, 8 + i * 34, 14, 9, '#a9adb3', 500));
      heatmap(ctx, 10, 30, 170, 150, [0.22 + rng() * 0.05, 0.78 - rng() * 0.05], 0.05);
      rect(ctx, 188, 30, 60, 150, C.screen2);
      text(ctx, 'dB SPL', 194, 46, 8, '#cfd3d8', 700, true);
      for (let i = 0; i < 6; i++) text(ctx, `${104 - i * 4}`, 194, 64 + i * 18, 8, C.screenDim, 500, true);
      text(ctx, f.text, 10, 204, 12, C.screenText, 700);
      text(ctx, '2.0 kHz · 1/3 oct', 10, 222, 8, C.screenDim, 500, true);
    },
    // 1 커버리지(단면) — 스피커에서 퍼지는 선
    (ctx, f) => {
      paper(ctx, '#0f1720');
      text(ctx, f.text, 10, 20, 11, C.screenText, 700);
      line(ctx, [10, 210, 246, 210], '#55606e', 2);
      line(ctx, [120, 210, 246, 170], '#55606e', 2);
      for (let i = 0; i < 6; i++) rect(ctx, 22, 50 + i * 12, 16, 11, '#d7dade');
      for (let i = 0; i < 9; i++) {
        const ang = 0.05 + i * 0.07;
        const col = i < 3 ? '#ff6a3d' : i < 6 ? '#f3c14b' : '#4fa3ff';
        line(ctx, [38, 60 + i * 6, 38 + Math.cos(ang) * 240, 60 + i * 6 + Math.sin(ang) * 240], col, 1.5);
      }
      text(ctx, '뒷줄 −9dB ?', 160, 236, 10, '#ff7a4a', 700);
    },
    // 2 딜레이 정렬 — 임펄스 응답 두 개
    (ctx, f, rng) => {
      paper(ctx, C.screen);
      text(ctx, f.text, 10, 20, 11, C.screenText, 700);
      [['MAIN', 70, '#64d17a'], ['FILL', 160, '#5b8ce6']].forEach(([n, y, col], k) => {
        line(ctx, [10, y as number, 246, y as number], C.screenLine, 1);
        text(ctx, n as string, 12, (y as number) - 30, 9, C.screenDim, 700, true);
        ctx.strokeStyle = col as string;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let x = 0; x < 236; x += 2) {
          const t = x - (k ? 118 : 80);
          const v = t > 0 ? Math.exp(-t / 12) * Math.sin(t / 2) * 40 : (rng() - 0.5) * 2;
          if (x === 0) ctx.moveTo(10 + x, (y as number) - v);
          else ctx.lineTo(10 + x, (y as number) - v);
        }
        ctx.stroke();
      });
      line(ctx, [90, 30, 90, 200], '#ff7a4a', 1.5, [4, 3]);
      line(ctx, [128, 30, 128, 200], '#ff7a4a', 1.5, [4, 3]);
      text(ctx, 'Δ 3.4 ms ?', 96, 222, 12, '#ff7a4a', 700, true);
    },
  ],

  // RTA 2장
  rta: [
    (ctx, f, rng) => {
      paper(ctx, C.screen);
      text(ctx, f.text, 10, 20, 11, C.screenText, 700);
      for (let i = 0; i < 6; i++) line(ctx, [10, 40 + i * 30, 246, 40 + i * 30], C.screenLine, 1);
      for (let i = 0; i < 30; i++) {
        const h = 30 + Math.sin(i * 0.5 + rng() * 2) * 25 + rng() * 60;
        rect(ctx, 12 + i * 7.8, 196 - h, 5, h, 'rgba(91,140,230,0.75)');
      }
      ['63', '250', '1k', '4k', '16k'].forEach((l, i) => text(ctx, l, 14 + i * 56, 214, 8, C.screenDim, 500, true));
      text(ctx, 'PEAK 125Hz ?', 10, 240, 9, '#ff7a4a', 700, true);
    },
    // 1 전달함수 — 크기/위상 두 패널
    (ctx, f, rng) => {
      paper(ctx, '#15181c');
      text(ctx, f.text, 10, 18, 10, C.screenText, 700);
      [[28, 'MAG'], [138, 'PHASE']].forEach(([y0, n]) => {
        rect(ctx, 10, y0 as number, 236, 100, '#1d2126', C.screenLine, 1);
        text(ctx, n as string, 16, (y0 as number) + 14, 8, C.screenDim, 700, true);
        ctx.strokeStyle = n === 'MAG' ? '#ff7a4a' : '#64d17a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let x = 0; x <= 230; x += 3) {
          const y = n === 'MAG' ? 78 + Math.sin(x / 22) * 14 + (rng() - 0.5) * 5 : (((x * 1.7) % 90) + (y0 as number) + 5);
          if (x === 0) ctx.moveTo(13 + x, y);
          else ctx.lineTo(13 + x, y);
        }
        ctx.stroke();
      });
      rect(ctx, 10, 242, 236 * 0.62, 6, '#5b8ce6');
      text(ctx, 'COH', 246, 249, 7, C.screenDim, 700, true, 'right');
    },
  ],

  // 콘솔 소프트웨어 2장
  console: [
    (ctx, f, rng) => {
      paper(ctx, C.screen);
      rect(ctx, 0, 0, 256, 22, C.screen2);
      text(ctx, f.text, 8, 15, 10, C.screenText, 700);
      for (let i = 0; i < 8; i++) {
        const x = 10 + i * 30;
        rect(ctx, x, 30, 26, 190, C.screen2);
        rect(ctx, x + 11, 50, 4, 150, '#15171a');
        rect(ctx, x + 3, 70 + rng() * 110, 20, 10, '#d7dade');
        rect(ctx, x + 3, 34, 20, 10, i % 3 === 0 ? '#ff4f24' : '#4b5058');
        const m = 40 + rng() * 120;
        rect(ctx, x + 19, 200 - m, 3, m, '#64d17a');
        text(ctx, `${i + 1}`, x + 13, 214, 8, C.screenDim, 600, true, 'center');
      }
      text(ctx, 'SCENE 012 · 저장 안 됨', 8, 242, 9, '#ff7a4a', 600);
    },
    // 1 모니터 센드 — 노브 매트릭스
    (ctx, f, rng) => {
      paper(ctx, '#2a2c30');
      rect(ctx, 0, 0, 256, 22, '#3a3d42');
      text(ctx, f.text, 8, 15, 10, C.screenText, 700);
      ['MIX1', 'MIX2', 'MIX3', 'MIX4', 'IEM L', 'IEM R'].forEach((m, r) => {
        const y = 36 + r * 34;
        text(ctx, m, 8, y + 14, 8, C.screenDim, 700, true);
        for (let c = 0; c < 6; c++) {
          const x = 64 + c * 32;
          circle(ctx, x, y + 10, 11, '#1b1d20', '#4b5058', 2);
          const a = -2.2 + rng() * 4.4;
          line(ctx, [x, y + 10, x + Math.cos(a) * 9, y + 10 + Math.sin(a) * 9], r > 3 && c === 5 ? '#ff7a4a' : '#7ab8ff', 2.5);
        }
      });
      text(ctx, 'IEM 송신기 ?', 8, 246, 9, '#ff7a4a', 700);
    },
  ],

  // 3D 모델 2장
  cad: [
    (ctx, f, rng) => {
      paper(ctx, C.screen);
      text(ctx, f.text, 10, 20, 11, C.screenText, 700);
      const p = (x: number, y: number, z: number): [number, number] => [128 + (x - z) * 0.86, 150 + (x + z) * 0.5 - y];
      const L = (a: [number, number, number], b: [number, number, number], c = '#7f8a99') => {
        const pa = p(...a);
        const pb = p(...b);
        line(ctx, [pa[0], pa[1], pb[0], pb[1]], c, 1.2);
      };
      const W = 90, D = 70, H = 70;
      for (let i = 0; i <= 6; i++) {
        L([-W + (i * 2 * W) / 6, 0, -D], [-W + (i * 2 * W) / 6, 0, D], '#4a5260');
        L([-W, 0, -D + (i * 2 * D) / 6], [W, 0, -D + (i * 2 * D) / 6], '#4a5260');
      }
      L([-W, 0, -D], [-W, H, -D]); L([W, 0, -D], [W, H, -D]); L([-W, H, -D], [W, H, -D]);
      L([-W, 0, D], [-W, H, D]); L([-W, H, -D], [-W, H, D]);
      L([-50, 18, -D], [50, 18, -D], '#cfd3d8'); L([-50, 18, -D], [-50, 18, -30], '#cfd3d8');
      L([50, 18, -D], [50, 18, -30], '#cfd3d8'); L([-50, 18, -30], [50, 18, -30], '#cfd3d8');
      [-60, 60].forEach((x) => {
        const a = p(x, 60, -50);
        rect(ctx, a[0] - 5, a[1] - 9, 10, 18, '#ff4f24');
      });
      text(ctx, `RT60 ${(0.6 + rng() * 0.6).toFixed(2)}s ?`, 10, 244, 9, C.screenDim, 600, true);
    },
    // 1 어레이 스플레이 각도 — 측면도
    (ctx, f) => {
      paper(ctx, '#e8ecf1');
      text(ctx, f.text, 10, 22, 12, C.ink, 700);
      line(ctx, [60, 34, 60, 46], C.ink, 2);
      rect(ctx, 40, 46, 40, 6, C.ink);
      let y = 52;
      let ang = 0;
      for (let i = 0; i < 8; i++) {
        ctx.save();
        ctx.translate(60, y);
        ctx.rotate(ang);
        rect(ctx, -22, 0, 44, 14, '#3a3d42');
        ctx.restore();
        text(ctx, `${(ang * 57.3).toFixed(0)}°`, 96, y + 12, 8, i === 5 ? C.signal : C.g3, 700, true);
        y += 14 * Math.cos(ang);
        ang += 0.03 + i * 0.012;
      }
      line(ctx, [20, 230, 240, 230], C.g2, 2);
      for (let i = 0; i < 5; i++) line(ctx, [60, 100, 140 + i * 25, 230], 'rgba(59,111,216,0.5)', 1);
      text(ctx, '트림 높이 ?', 150, 70, 11, C.signal, 700);
    },
  ],

  // DAW 1장
  daw: [
    (ctx, f, rng) => {
      paper(ctx, C.screen);
      text(ctx, f.text, 8, 16, 10, C.screenText, 700);
      const cols = ['#d86a4a', '#d8a64a', '#6aa86a', '#4a8ad8', '#9a6ad8', '#d84a8a'];
      for (let t = 0; t < 9; t++) {
        const y = 28 + t * 24;
        rect(ctx, 0, y, 48, 22, C.screen2);
        text(ctx, ['KICK', 'SN', 'OH', 'BASS', 'GTR', 'KEY', 'VOX', 'AMB', 'CLK'][t], 6, y + 15, 8, '#cfd3d8', 600, true);
        let x = 52;
        while (x < 250) {
          const w = 20 + rng() * 60;
          rect(ctx, x, y + 2, Math.min(w, 252 - x), 18, cols[t % cols.length] + '88');
          ctx.strokeStyle = cols[t % cols.length];
          ctx.lineWidth = 1;
          ctx.beginPath();
          for (let k = 0; k < Math.min(w, 252 - x); k += 3) ctx.lineTo(x + k, y + 11 + (rng() - 0.5) * 12);
          ctx.stroke();
          x += w + 6 + rng() * 20;
        }
      }
      line(ctx, [140, 26, 140, 250], '#ffffff', 1);
    },
  ],

  // DM·메신저 8장 — 앱마다 다른 화면
  dm: [
    // 0 인스타그램 DM
    (ctx, f) => {
      paper(ctx, '#ffffff');
      rect(ctx, 0, 0, 256, 32, '#fafafa');
      circle(ctx, 20, 16, 9, '#d9a7c7');
      text(ctx, 'livehall_official', 36, 20, 10, C.ink, 700);
      bubble(ctx, '안녕하세요, 대관 문의드려요', true, 48, '#3b6fd8', '#efefef');
      bubble(ctx, '네 말씀하세요', false, 82, '#3b6fd8', '#efefef');
      bubble(ctx, f.text, true, 116, '#3b6fd8', '#efefef');
      text(ctx, '읽음 · 2일 전', 244, 158, 8, C.g3, 500, false, 'right');
      rrect(ctx, 12, 220, 232, 26, 13, undefined, C.g1, 1.5);
      text(ctx, '메시지 보내기…', 24, 237, 9, C.g3, 500);
    },
    // 1 카카오톡 채널
    (ctx, f) => {
      paper(ctx, '#b2c7d9');
      rect(ctx, 0, 0, 256, 30, '#a3b8ca');
      text(ctx, '〈  공연장 채널', 10, 20, 11, C.ink, 700);
      rrect(ctx, 12, 44, 30, 30, 10, '#ffffff');
      text(ctx, '공연장', 50, 52, 8, C.ink, 600);
      bubble(ctx, f.text, false, 58, '#fee500', '#ffffff', C.ink, C.ink, 6);
      bubble(ctx, '장비 리스트도 부탁드려요', true, 104, '#fee500', '#ffffff', C.ink, C.ink, 6);
      bubble(ctx, '네~', false, 140, '#fee500', '#ffffff', C.ink, C.ink, 6);
      text(ctx, '1', 186, 132, 9, '#f0a020', 800);
      rect(ctx, 0, 220, 256, 36, '#ffffff');
    },
    // 2 문자(SMS)
    (ctx, f) => {
      paper(ctx, '#ffffff');
      rect(ctx, 0, 0, 256, 40, '#f7f7f7');
      circle(ctx, 128, 16, 10, C.g2);
      text(ctx, '010-****-1234', 128, 36, 8, C.g3, 600, false, 'center');
      text(ctx, '문자 메시지 · 오늘 14:02', 128, 60, 8, C.g3, 500, false, 'center');
      bubble(ctx, f.text, true, 70, '#34c759', '#e9e9eb');
      bubble(ctx, '모니터 IEM 쓸 수 있는지요', true, 104, '#34c759', '#e9e9eb');
      text(ctx, '전송됨', 244, 146, 8, C.g3, 500, false, 'right');
      text(ctx, '답장 없음', 128, 200, 10, C.signal, 700, false, 'center');
    },
    // 3 이메일 작성
    (ctx, f, rng) => {
      paper(ctx, '#ffffff');
      rect(ctx, 0, 0, 256, 26, '#404040');
      text(ctx, '새 메일', 10, 17, 10, '#ffffff', 700);
      [['받는 사람', 'rental@livehall.kr'], ['제목', f.text]].forEach(([k, v], i) => {
        const y = 30 + i * 24;
        text(ctx, k, 10, y + 15, 9, C.g3, 600);
        text(ctx, v, 70, y + 15, 9, C.ink, 600);
        line(ctx, [10, y + 22, 246, y + 22], C.g1, 1);
      });
      bars(ctx, 10, 92, 230, 6, 14, rng);
      rrect(ctx, 10, 186, 120, 26, 4, C.paper2, C.g1, 1);
      text(ctx, '📎 input_list.pdf', 18, 203, 9, C.ink, 600);
      rrect(ctx, 182, 222, 64, 26, 13, C.blue);
      text(ctx, '보내기', 214, 239, 10, '#ffffff', 700, false, 'center');
    },
    // 4 받은편지함
    (ctx, f) => {
      paper(ctx, '#ffffff');
      rect(ctx, 0, 0, 256, 30, '#f2f2f2');
      text(ctx, '받은편지함', 12, 20, 11, C.ink, 800);
      const rows: [string, string, boolean][] = [['공연장 A', f.text, true], ['밴드 매니저', '스테이지 플랏 송부', false], ['공연장 B', 'Re: Re: 대관 가능 일정', true], ['엔지니어', '콘솔 파일 공유', false], ['공연장 C', '자동응답: 부재중', false], ['공연장 A', 'Re: 장비 리스트', true]];
      rows.forEach(([from, subj, unread], i) => {
        const y = 32 + i * 37;
        if (unread) circle(ctx, 10, y + 18, 3.5, C.blue);
        text(ctx, from, 20, y + 15, 10, C.ink, unread ? 800 : 500);
        text(ctx, subj, 20, y + 29, 9, i === 4 ? C.signal : C.g3, 500);
        line(ctx, [0, y + 36, 256, y + 36], C.g1, 1);
      });
    },
    // 5 사진 첨부 대화
    (ctx, f, rng) => {
      paper(ctx, '#f0f2f5');
      rect(ctx, 0, 0, 256, 30, '#ffffff');
      text(ctx, '공연장 담당자', 12, 20, 11, C.ink, 700);
      rrect(ctx, 12, 42, 150, 110, 10, '#ffffff');
      photo(ctx, 18, 48, 138, 80, 'console', rng);
      text(ctx, 'IMG_2041.jpg', 20, 144, 8, C.g3, 500, true);
      bubble(ctx, f.text, false, 160, C.blue, '#ffffff');
      bubble(ctx, '모델명이 안 보여요 ㅠ', true, 196, C.blue, '#ffffff');
    },
    // 6 읽씹 — 내 메시지만 쌓임
    (ctx) => {
      paper(ctx, '#ffffff');
      rect(ctx, 0, 0, 256, 30, '#fafafa');
      text(ctx, 'hall_manager', 12, 20, 11, C.ink, 700);
      ['혹시 확인 가능하실까요?', '리허설 시간만이라도…', '다음 주 공연이라서요', '연락 부탁드립니다!'].forEach((m, i) => bubble(ctx, m, true, 44 + i * 36, '#3b6fd8', '#efefef'));
      text(ctx, '읽음', 244, 200, 9, C.g3, 600, false, 'right');
      text(ctx, '…', 128, 236, 20, C.g2, 800, false, 'center');
    },
    // 7 통화 기록
    (ctx, f) => {
      paper(ctx, '#ffffff');
      text(ctx, '최근 기록', 12, 28, 14, C.ink, 800);
      const rows: [string, string, boolean][] = [['공연장 A', '부재중 · 오전 11:02', true], ['공연장 A', '발신 · 0분 42초', false], ['공연장 B', '부재중 · 어제', true], ['공연장 C', '발신 · 2분 10초', false], ['공연장 A', '부재중 · 3일 전', true]];
      rows.forEach(([n, s, miss], i) => {
        const y = 44 + i * 38;
        circle(ctx, 24, y + 16, 12, C.paper2);
        text(ctx, '☎', 24, y + 21, 11, miss ? C.signal : C.g3, 600, false, 'center');
        text(ctx, n, 44, y + 14, 11, miss ? C.signal : C.ink, 700);
        text(ctx, s, 44, y + 28, 8, C.g3, 500);
        line(ctx, [44, y + 36, 256, y + 36], C.g1, 1);
      });
      text(ctx, f.text, 12, 244, 10, C.g3, 600);
    },
  ],

  // 메모 6장
  memo: [
    // 0 줄 노트
    (ctx, f, rng) => {
      paper(ctx, '#fff6c9');
      for (let i = 0; i < 9; i++) line(ctx, [0, 50 + i * 22, 256, 50 + i * 22], 'rgba(59,111,216,0.25)', 1);
      line(ctx, [30, 0, 30, 256], 'rgba(255,79,36,0.4)', 1.5);
      text(ctx, `☎ ${f.date === '?' ? '날짜 모름' : f.date}`, 40, 34, 10, C.g3, 600);
      ctx.save();
      ctx.translate(40, 70);
      ctx.rotate(-0.04 + rng() * 0.05);
      text(ctx, f.text, 0, 0, 18, C.pen, 600);
      text(ctx, '콘솔 → ?', 0, 44, 13, C.pen, 500);
      text(ctx, '모니터 4? 3?', 0, 66, 13, C.pen, 500);
      ctx.restore();
      ctx.strokeStyle = C.signal;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(150, 136, 40, 16, -0.1, 0, Math.PI * 2);
      ctx.stroke();
    },
    // 1 포스트잇 — 모니터에 붙은
    (ctx, f) => {
      paper(ctx, '#2b2d31');
      rect(ctx, 0, 180, 256, 76, '#1b1c1f');
      ctx.save();
      ctx.translate(128, 110);
      ctx.rotate(0.06);
      rect(ctx, -78, -78, 156, 150, '#ffd84d');
      rect(ctx, -78, -78, 156, 18, '#f3c933');
      text(ctx, f.text, -64, -30, 16, C.pen, 700);
      text(ctx, '내일 10시 재통화', -64, 0, 12, C.pen, 500);
      text(ctx, '☎ 02-3**-****', -64, 28, 11, C.pen, 500);
      ctx.restore();
    },
    // 2 모눈 노트 — 손으로 쓴 표
    (ctx, f) => {
      paper(ctx, '#fbfbf7');
      for (let i = 0; i <= 256; i += 12) {
        line(ctx, [i, 0, i, 256], 'rgba(59,111,216,0.12)', 1);
        line(ctx, [0, i, 256, i], 'rgba(59,111,216,0.12)', 1);
      }
      text(ctx, f.text, 18, 36, 15, C.pen, 700);
      line(ctx, [18, 52, 230, 52], C.pen, 1.5);
      line(ctx, [96, 52, 96, 200], C.pen, 1.5);
      [['DI', '4개?'], ['콘솔', '디지털'], ['모니터', '4대'], ['마이크', '모름'], ['엔지니어', '있음']].forEach(([k, v], i) => {
        text(ctx, k, 22, 76 + i * 28, 12, C.pen, 600);
        text(ctx, v, 104, 76 + i * 28, 12, v.includes('?') || v === '모름' ? C.signal : C.pen, 600);
      });
    },
    // 3 냅킨 스케치 — 무대 그림
    (ctx, f) => {
      paper(ctx, '#f2ece0');
      ctx.strokeStyle = C.pen;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(30, 80);
      ctx.quadraticCurveTo(128, 64, 226, 82);
      ctx.lineTo(220, 170);
      ctx.quadraticCurveTo(128, 182, 36, 168);
      ctx.closePath();
      ctx.stroke();
      [70, 128, 186].forEach((x) => {
        ctx.beginPath();
        ctx.ellipse(x, 128, 12, 7, 0, 0, Math.PI * 2);
        ctx.stroke();
      });
      text(ctx, 'PAR × 8 (고정)', 60, 50, 12, C.pen, 600);
      text(ctx, f.text, 40, 214, 17, C.pen, 700);
      text(ctx, '큐 X', 170, 240, 13, C.signal, 700);
    },
    // 4 화이트보드 사진
    (ctx, f) => {
      paper(ctx, '#8f8a82');
      rect(ctx, 14, 20, 228, 200, '#f4f6f6', '#c9cccc', 4);
      text(ctx, '9/14 리허설', 30, 56, 15, '#1f6f3f', 700);
      text(ctx, f.text, 30, 92, 15, '#1f3f8f', 700);
      text(ctx, '→ 사진 찍어 둘 것', 30, 124, 12, '#1f3f8f', 600);
      ctx.strokeStyle = '#c4302b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(110, 88, 92, 22, 0, 0, Math.PI * 2);
      ctx.stroke();
      rect(ctx, 14, 226, 228, 10, '#6b665e');
      rect(ctx, 60, 228, 30, 6, '#2b6ad8');
      rect(ctx, 100, 228, 30, 6, '#c4302b');
    },
    // 5 체크리스트 — 찢은 종이
    (ctx, f) => {
      paper(ctx, '#e9e4da');
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(24, 16);
      for (let x = 24; x <= 232; x += 8) ctx.lineTo(x, 16 + (x % 16 ? 4 : 0));
      ctx.lineTo(232, 240);
      ctx.lineTo(24, 240);
      ctx.closePath();
      ctx.fill();
      text(ctx, '공연 전 확인', 40, 48, 13, C.ink, 800);
      [f.text, '심벌 개인 지참', '케이블 여분', '전원 위치', '대기실'].forEach((it, i) => {
        const y = 70 + i * 32;
        rect(ctx, 40, y, 14, 14, undefined, C.ink, 1.5);
        if (i === 1) line(ctx, [42, y + 7, 46, y + 12, 53, y + 2], C.pen, 2);
        text(ctx, it, 64, y + 12, 12, i === 0 ? C.signal : C.ink, 600);
      });
    },
  ],
};

function heatmap(ctx: Ctx, x0: number, y0: number, w: number, h: number, sx: number[], noise: number) {
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const v = y / h;
      let e = 0;
      sx.forEach((s) => (e += Math.exp(-((u - s) ** 2) * 6 - (v - 0.05) ** 2 * 2.2)));
      e = Math.min(1, e * 0.9 + noise * Math.sin(u * 40) * Math.sin(v * 30));
      const r = e > 0.5 ? 255 : Math.round(60 + e * 2 * 195);
      const g = e > 0.5 ? Math.round(255 - (e - 0.5) * 2 * 180) : Math.round(90 + e * 2 * 150);
      const b = e > 0.5 ? Math.round(80 - (e - 0.5) * 2 * 60) : Math.round(200 - e * 2 * 150);
      const k = (y * w + x) * 4;
      img.data[k] = r;
      img.data[k + 1] = g;
      img.data[k + 2] = b;
      img.data[k + 3] = 255;
    }
  // putImageData는 변환 행렬을 무시하므로 임시 캔버스를 거쳐 그립니다
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  off.getContext('2d')!.putImageData(img, 0, 0);
  ctx.drawImage(off, x0, y0);
}

function snsHeader(ctx: Ctx, dark: boolean) {
  circle(ctx, 20, 18, 9, '#d9a7c7');
  text(ctx, 'livehall_official', 36, 22, 10, dark ? '#ffffff' : C.ink, 700);
  text(ctx, '···', 244, 22, 12, dark ? '#ffffff' : C.ink, 700, false, 'right');
}

function snsPost(ctx: Ctx, f: Fragment, rng: Rng, scene: string, bg: string) {
  const dark = bg === '#000000';
  paper(ctx, bg);
  snsHeader(ctx, dark);
  photo(ctx, 0, 34, 256, 160, scene, rng);
  text(ctx, '♡  ◯  ➤', 12, 214, 12, dark ? '#ffffff' : C.ink, 600);
  text(ctx, `#${f.text.replace(/\s/g, '')}`, 12, 234, 11, dark ? '#8ab4ff' : C.blue, 600);
  text(ctx, `좋아요 ${Math.floor(rng() * 300 + 20)}개 · ${f.date === '?' ? '날짜 ?' : f.date}`, 12, 250, 8, dark ? '#aaaaaa' : C.g3, 500);
}

function snsGrid(ctx: Ctx, rng: Rng) {
  paper(ctx, '#ffffff');
  snsHeader(ctx, false);
  [['게시물', '214'], ['팔로워', '3.1k'], ['팔로잉', '88']].forEach(([k, v], i) => {
    text(ctx, v, 70 + i * 66, 52, 12, C.ink, 800, false, 'center');
    text(ctx, k, 70 + i * 66, 66, 8, C.g3, 500, false, 'center');
  });
  const scenes = ['crowd', 'stage', 'lights', 'drums', 'amp', 'array', 'room', 'console', 'crowd'];
  scenes.forEach((s, i) => photo(ctx, 2 + (i % 3) * 85, 76 + Math.floor(i / 3) * 60, 83, 58, s, rng));
}

/** 한 칸을 그립니다. variant는 같은 종류 안에서의 등장 순서입니다 */
export function drawFragment(ctx: Ctx, f: Fragment, variant: number, x: number, y: number, cell: number, rng: Rng) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, cell, cell);
  ctx.clip();
  ctx.translate(x, y);
  ctx.scale(cell / 256, cell / 256);
  const list = variants[f.kind];
  list[variant % list.length](ctx, f, rng);
  // 출처 태그와 확인일
  const unknown = f.date === '?';
  font(ctx, 9, 700);
  const tw = ctx.measureText(f.source).width + 14;
  rrect(ctx, 256 - tw - 6, 256 - 20, tw, 15, 7.5, 'rgba(35,32,28,0.82)');
  text(ctx, f.source, 256 - tw + 1, 256 - 9, 9, '#ffffff', 700);
  if (unknown) {
    rrect(ctx, 6, 256 - 20, 52, 15, 7.5, C.signal);
    text(ctx, '확인일 ?', 13, 256 - 9, 9, '#ffffff', 700);
  }
  ctx.strokeStyle = 'rgba(35,32,28,0.35)';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, 253, 253);
  ctx.restore();
}

/** 종류별 그림 수(디버그·문서용) */
export const variantCounts = Object.fromEntries(Object.entries(variants).map(([k, v]) => [k, v.length]));
