import { createHash } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";
import { loadEnv, type Plugin } from "vite";
import type { ImageManifest, ImageVariant } from "../lib/image-variants";

const directory = "optimized-venue-images";
const prefix = "/storage/v1/object/public/venue-images/";
const maxSourceBytes = 15 * 1024 * 1024;

export async function makeImageVariants(input: Uint8Array) {
  const image = sharp(input, { limitInputPixels: 25_000_000 }).rotate();
  const metadata = await image.metadata();
  // Keep animated images animated by leaving their original URLs alone.
  if ((metadata.pages ?? 1) > 1) return [];
  const variants: { data: Buffer; width: number; height: number }[] = [];
  for (const width of [320, 640, 1280, 1920]) {
    const { data, info } = await image.clone().resize({ width, withoutEnlargement: true })
      .webp({ quality: 78, effort: 4 }).toBuffer({ resolveWithObject: true });
    if (data.length < input.byteLength && !variants.some((item) => item.width === info.width)) {
      variants.push({ data, width: info.width, height: info.height });
    }
  }
  return variants;
}

/** Generates static assets once per build, avoiding paid runtime image transforms. */
export function publicVenueImages(): Plugin {
  let manifest: ImageManifest = {};
  let prepared: Promise<void> | undefined;
  const moduleId = "virtual:public-venue-images";
  return {
    name: "matrix-public-venue-images",
    enforce: "pre",
    async configResolved(config) {
      if (config.command !== "build") return;
      prepared ??= (async () => {
        const env = { ...loadEnv(config.mode, config.root, "NEXT_PUBLIC_"), ...process.env };
        const url = env.NEXT_PUBLIC_SUPABASE_URL;
        const key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
        const output = path.join(config.root, "public", directory);
        await rm(output, { recursive: true, force: true });
        if (!url || !key) {
          config.logger.warn("[public-images] No public Supabase build variables; using original images.");
          return;
        }
        const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
        const { data, error } = await client.from("venues").select("venue_images(storage_path,public_url,sort_order,created_at)").order("id")
          .abortSignal(AbortSignal.timeout(15_000));
        if (error) {
          config.logger.warn("[public-images] Public photo list unavailable; using original images.");
          return;
        }
        const sources = new Map<string, Set<string>>();
        // Covers come first, then second photos, so the limit below never drops a cover.
        const galleries = (data ?? []).map(venue => [...venue.venue_images ?? []].sort((a, b) =>
          (a.sort_order ?? 0) - (b.sort_order ?? 0) || String(a.created_at ?? "").localeCompare(String(b.created_at ?? ""))));
        const photos = galleries.flatMap(gallery => gallery.map((photo, position) => ({ photo, position })))
          .sort((a, b) => a.position - b.position);
        for (const { photo } of photos) {
          const aliases = [photo.public_url, photo.storage_path ? `${url.replace(/\/$/, "")}${prefix}${photo.storage_path.split("/").map(encodeURIComponent).join("/")}` : null];
          for (const raw of aliases) {
            if (!raw) continue;
            try {
              const source = new URL(raw);
              // Only our own public venue bucket, never arbitrary remote/private URLs.
              if (source.protocol !== "https:" || !source.pathname.startsWith(prefix)) continue;
              source.host = new URL(url).host;
              source.hash = "";
              const existing = sources.get(source.href) ?? new Set<string>();
              existing.add(raw); existing.add(source.href); sources.set(source.href, existing);
            } catch { /* Invalid legacy URL: preserve the existing display fallback. */ }
          }
        }
        await mkdir(output, { recursive: true });
        const downloads = [...sources].slice(0, 500);
        const total = downloads.length;
        if (sources.size > total) config.logger.warn(`[public-images] Processing ${total} photos; remaining photos keep their original URLs.`);
        let sourceBytes = 0, displayBytes = 0, failed = 0;
        const persistent = path.join(config.root, "node_modules/.cache/matrix-photos");
        await mkdir(persistent, { recursive: true });
        async function worker() {
          for (let entry = downloads.shift(); entry; entry = downloads.shift()) {
            const [source, aliases] = entry;
            try {
              // Stored upload paths are unique. Revalidate the build cache daily.
              const cacheFile = path.join(persistent, createHash("sha256").update(`${source}:${Math.floor(Date.now() / 86_400_000)}`).digest("hex"));
              let input: Buffer;
              try { input = await readFile(cacheFile); } catch {
                const response = await fetch(source, { redirect: "error", signal: AbortSignal.timeout(12_000) });
                if (!response.ok || !response.headers.get("content-type")?.startsWith("image/") || Number(response.headers.get("content-length")) > maxSourceBytes) throw new Error("Invalid photo response");
                const chunks: Uint8Array[] = []; let size = 0;
                const reader = response.body!.getReader();
                try {
                  for (;;) {
                    const { value, done } = await reader.read(); if (done) break;
                    size += value.byteLength;
                    if (size > maxSourceBytes) throw new Error("Photo too large");
                    chunks.push(value);
                  }
                } finally { await reader.cancel(); }
                input = Buffer.concat(chunks);
                await writeFile(cacheFile, input);
              }
              const resized = await makeImageVariants(input);
              const variants: ImageVariant[] = [];
              for (const image of resized) {
                const name = `${createHash("sha256").update(image.data).digest("hex").slice(0, 24)}-${image.width}.webp`;
                await writeFile(path.join(output, name), image.data);
                variants.push({ src: `/${directory}/${name}`, width: image.width, height: image.height });
              }
              if (variants.length) {
                for (const alias of aliases) manifest[alias] = variants;
                sourceBytes += input.byteLength;
                displayBytes += resized.find((image) => image.width >= 640)?.data.length ?? resized.at(-1)!.data.length;
              }
            } catch { failed++; }
          }
        }
        await Promise.all([worker(), worker(), worker()]);
        config.logger.info(`[public-images] ${total - failed} photos processed; card images ${(sourceBytes / 1_000_000).toFixed(2)} MB → ${(displayBytes / 1_000_000).toFixed(2)} MB. ${failed} originals retained.`);
      })();
      await prepared;
    },
    resolveId(id) { if (id === moduleId) return `\0${moduleId}`; },
    load(id) { if (id === `\0${moduleId}`) return `export default ${JSON.stringify(manifest)}`; },
  };
}
