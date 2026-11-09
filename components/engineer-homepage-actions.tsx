"use client";

/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import type { ReactNode } from "react";

export function EngineerHomepageShare({ path }: { path: string }) {
  const [message, setMessage] = useState("");
  const [fallbackUrl, setFallbackUrl] = useState("");
  const copy = async () => {
    const url = new URL(path, window.location.origin).href;
    try { await navigator.clipboard.writeText(url); setFallbackUrl(""); setMessage("개인 홈페이지 주소를 복사했습니다."); }
    catch { setFallbackUrl(url); setMessage("아래 주소를 선택해 복사해 주세요."); }
  };
  return <div className="engineer-homepage-share"><button type="button" onClick={() => void copy()}>주소 복사 ↗</button><span role="status">{message}</span>{fallbackUrl && <input aria-label="복사할 개인 홈페이지 주소" readOnly value={fallbackUrl} onFocus={(event) => event.target.select()} />}</div>;
}

export function EngineerHomepageImage({ src, alt, className, children, eager = false }: { src: string | null; alt: string; className: string; children?: ReactNode; eager?: boolean }) {
  const [failed, setFailed] = useState<string | null>(null);
  return <div className={className}>{src && src !== failed ? <img src={src} alt={alt} loading={eager ? "eager" : "lazy"} onError={() => setFailed(src)} /> : children}</div>;
}
