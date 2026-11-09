"use client";

/* eslint-disable @next/next/no-img-element */
import { useState, type ImgHTMLAttributes } from "react";
import manifest from "virtual:public-venue-images";
import { imageVariantProps } from "@/lib/image-variants";

/** Build-time WebP variants; new/legacy URLs keep working until the next build. */
export function PublicImage({ src, sizes = "100vw", alt, onError, ...props }: Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "srcSet"> & { src: string }) {
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const image = failedSource === src ? { src } : imageVariantProps(src, sizes, manifest);
  return <img {...props} {...image} alt={alt ?? ""} loading={props.loading ?? "lazy"} decoding="async" onError={(event) => {
    if (image.src !== src) setFailedSource(src);
    else onError?.(event);
  }} />;
}
