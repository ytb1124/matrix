// CSS 토큰(MatrixIntro.module.css의 --mx-*)과 같은 값을 유지하세요.
// 기존 사이트의 흰 배경(#f6f6f4 계열)에 맞춘 팔레트입니다.
export const palette = {
  bg: '#ffffff',          // 웜 화이트 — 배경(사이트 배경과 동일 계열)
  bgDim: '#f0eeea',       // 마지막 장면에서 객석 조명이 꺼질 때의 배경
  ink: '#171717',         // 딥 차콜 — 글자, 트러스
  body: '#433c37',        // 타일 몸체 = 로고 엄버
  logoInk: '#433c37',     // 로고 선·글자(기존 로고 색)
  logoPaper: '#ebe8e1',   // 로고 바탕(배경보다 한 단계 어둡게 해 칸이 보이도록)
  signal: '#b84527',      // 시그널 오렌지 — 연결·신호 (기존 사이트 primary)
  tungsten: '#ffd6a3',    // 텅스텐 — 무대 조명
} as const;
