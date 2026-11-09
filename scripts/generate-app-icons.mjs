import sharp from "sharp";
import { mkdir, copyFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const publicDir = new URL("../public/", import.meta.url);
const iconsDir = new URL("icons/", publicDir);
await mkdir(iconsDir, { recursive: true });

// Keep the complete grid logo inside the rounded corners used by Apple web apps.
for (const size of [180, 192, 512]) {
  const inset = Math.round(size * 0.08);
  const logo = await sharp(fileURLToPath(new URL("matrix-logo.png", publicDir)))
    .resize(size - inset * 2, size - inset * 2, { fit: "contain", background: "#e6e6e6" })
    .flatten({ background: "#e6e6e6" })
    .png()
    .toBuffer();
  await sharp({ create: { width: size, height: size, channels: 3, background: "#e6e6e6" } })
    .composite([{ input: logo, left: inset, top: inset }])
    .removeAlpha()
    .png()
    .toFile(fileURLToPath(new URL(`matrix-${size}-v2.png`, iconsDir)));
}

// Safari also probes this conventional path when a page is saved to Home Screen.
await copyFile(new URL("matrix-180-v2.png", iconsDir), new URL("apple-touch-icon.png", publicDir));
