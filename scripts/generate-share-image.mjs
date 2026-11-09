import sharp from "sharp";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const logo = await sharp(fileURLToPath(new URL("public/matrix-logo.png", root)))
  .resize(280, 280, { fit: "contain", background: "#ffffff" })
  .png()
  .toBuffer();

// A wide card keeps the complete logo and headline inside chat preview crops.
const artwork = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#ffffff"/>
  <g font-family="Apple SD Gothic Neo, Noto Sans KR, sans-serif">
    <text x="64" y="105" fill="#191919" font-size="36" font-weight="800" letter-spacing="-1">MATRIX</text>
    <g fill="#191919" font-size="46" font-weight="800" letter-spacing="-2.5">
      <text x="60" y="285">공연을 준비하는 엔지니어와 아티스트를 위해</text>
      <text x="60" y="359">공간과 사람, 공연에 필요한 정보를 한곳에</text>
    </g>
    <path d="M64 505h1072" stroke="#dedbd7"/>
    <text x="64" y="561" fill="#615d58" font-size="20">공연장 정보  ·  기술 사양  ·  엔지니어</text>
    <text x="1136" y="561" text-anchor="end" fill="#191919" font-size="22" font-weight="600">stagematrix.site</text>
  </g>
</svg>`;

await sharp(Buffer.from(artwork))
  .composite([{ input: logo, left: 856, top: 179 }])
  .png()
  .toFile(fileURLToPath(new URL("public/matrix-share-v8.png", root)));
