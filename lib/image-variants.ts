export type ImageVariant = { src: string; width: number; height: number };
export type ImageManifest = Record<string, ImageVariant[]>;

export function imageVariantProps(src: string, sizes: string, manifest: ImageManifest) {
  const variants = manifest[src];
  if (!variants?.length) return { src };
  return {
    src: variants.at(-1)!.src,
    srcSet: variants.map((variant) => `${variant.src} ${variant.width}w`).join(", "),
    sizes,
  };
}
