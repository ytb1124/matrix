const LEGACY_HOSTNAME = "matrix.ytb1124.workers.dev";

// Serve this before rendering any page, including login and missing-page URLs.
// The notice needs no JavaScript, cookies, or dismiss handlers to stay visible.
export function siteMigrationResponse(url: Pick<URL, "hostname">): Response | null {
  if (url.hostname !== LEGACY_HOSTNAME) return null;

  return new Response(`<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, follow">
  <title>사이트 이전 안내 | MATRIX</title>
  <link rel="canonical" href="https://stagematrix.site/">
  <style>
    * { box-sizing: border-box; }
    html, body { margin: 0; min-height: 100%; }
    body { font-family: "Pretendard Variable", Pretendard, "Apple SD Gothic Neo", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #171717; background: #f6f6f4; }
    .brand { padding: 28px 32px; font-size: 24px; font-weight: 900; letter-spacing: -.06em; }
    .backdrop { position: fixed; inset: 0; display: flex; align-items: safe center; justify-content: center; overflow-y: auto; padding: 24px; background: rgb(0 0 0 / 72%); }
    .notice { width: 100%; max-width: 720px; padding: 64px 48px; border: 1px solid #dededb; border-top: 6px solid #ff4f24; border-radius: 16px; background: #fff; box-shadow: 0 24px 100px rgb(0 0 0 / 35%); text-align: center; }
    .eyebrow { margin: 0 0 24px; color: #c63212; font-size: 14px; font-weight: 800; letter-spacing: .12em; }
    h1 { margin: 0; font-size: clamp(30px, 6vw, 48px); font-weight: 850; letter-spacing: -.055em; line-height: 1.3; word-break: keep-all; }
    .description { margin: 24px 0 0; color: #666; font-size: 17px; line-height: 1.8; word-break: keep-all; }
    .address { display: block; margin: 30px 0; padding: 20px 12px; border: 1px solid #ffddcf; border-radius: 8px; background: #fff5f0; color: #c63212; font-size: clamp(23px, 5vw, 34px); font-weight: 800; letter-spacing: -.025em; }
    .action { display: flex; min-height: 60px; align-items: center; justify-content: center; gap: 12px; border-radius: 8px; padding: 16px; background: #ff4f24; color: #fff; font-size: 18px; font-weight: 750; text-decoration: none; }
    .action:hover { background: #df3c16; }
    .action:focus-visible { outline: 3px solid #171717; outline-offset: 4px; }
    .hint { margin: 20px 0 0; color: #777; font-size: 14px; line-height: 1.7; word-break: keep-all; }
    @media (max-width: 480px) {
      .backdrop { padding: 16px; }
      .notice { padding: 36px 22px; border-radius: 12px; }
      .description { font-size: 15px; }
      .action { font-size: 16px; }
    }
  </style>
</head>
<body>
  <div class="brand" aria-hidden="true" inert>MATRIX</div>
  <main class="backdrop">
    <section class="notice" role="dialog" aria-modal="true" aria-labelledby="migration-title" aria-describedby="migration-description">
      <p class="eyebrow">MATRIX · 사이트 이전 안내</p>
      <h1 id="migration-title">새로운 주소로<br>이전했습니다.</h1>
      <p class="description" id="migration-description">MATRIX의 모든 서비스는 새 홈페이지에서 이용하실 수 있습니다.<br>아래 버튼을 눌러 새 홈페이지로 이동해 주세요.</p>
      <strong class="address">stagematrix.site</strong>
      <a class="action" href="https://stagematrix.site/" autofocus>새 홈페이지로 이동하기 <span aria-hidden="true">→</span></a>
      <p class="hint">즐겨찾기와 저장한 홈페이지 주소도 새 주소로 변경해 주세요.</p>
    </section>
  </main>
</body>
</html>`, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Language": "ko",
      "Cache-Control": "no-store, must-revalidate",
      "X-Robots-Tag": "noindex, follow",
    },
  });
}
