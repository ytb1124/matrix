"use client";

/* eslint-disable @next/next/no-html-link-for-pages */
import { useEffect, useRef, useState } from "react";
import { signOutWithAdminPush } from "@/lib/admin-push-browser";
import { useSiteAuth } from "@/components/site-auth-provider";
import { accountAuthError, authCallbackUrl, kakaoAuthUrl } from "@/lib/account-auth";

export function SiteAccountMenu({ variant = "desktop", onNavigate }: { variant?: "desktop" | "mobile"; onNavigate?: () => void }) {
  const { supabase, user, loading, memberProfile } = useSiteAuth();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const inFlight = useRef(false);
  const menuRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (variant !== "desktop") return;
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target) && menuRef.current) menuRef.current.open = false;
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !menuRef.current?.open) return;
      menuRef.current.open = false;
      menuRef.current.querySelector('summary')?.focus();
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [variant]);

  const content = <div className="site-account-popover" onClick={(event) => {
    if (event.target instanceof Element && event.target.closest('a[href]')) onNavigate?.();
  }}>
    {loading ? <p className="site-account-loading" role="status">로그인 상태 확인 중…</p> : user ? <>
      <strong>{memberProfile?.nickname || user.name}님</strong>
      <span>{user.kakaoLinked ? "카카오 연결됨" : "이메일 계정"}</span>
    </> : <>
      <span>로그인하고 찜한 목록과 프로필을 관리하세요.</span>
      <a className="site-account-kakao" href="/login?next=%2Faccount">카카오로 로그인하기</a>
    </>}
    {user && <a href="/tools/rider">내 라이더 작업실</a>}
    <a href="/account/favorites">찜한 목록</a>
    <a href="/account">내 정보 설정</a>
    <a href="/engineers/me">내 엔지니어 프로필</a>
    {user && !user.kakaoLinked && supabase && <button type="button" disabled={pending} onClick={async () => {
      if (inFlight.current) return;
      inFlight.current = true; setPending(true); setMessage("");
      try {
        const next = window.location.pathname + window.location.search;
        window.location.assign(await kakaoAuthUrl(supabase.auth, authCallbackUrl(window.location.origin, next), true));
      } catch (error) { setMessage(accountAuthError(error)); }
      finally { inFlight.current = false; setPending(false); }
    }}>{pending ? "연결 중…" : "카카오 계정 연결"}</button>}
    {user && supabase && <button type="button" disabled={pending} onClick={async () => {
      if (inFlight.current) return;
      inFlight.current = true; setPending(true); setMessage("");
      try {
        const { error } = await signOutWithAdminPush(supabase);
        if (error) setMessage(accountAuthError(error));
      } catch (error) { setMessage(accountAuthError(error)); }
      finally { inFlight.current = false; setPending(false); }
    }}>로그아웃</button>}
    <a href="/admin" className="site-account-admin">관리자 설정</a>
    {message && <p role="alert">{message}</p>}
  </div>;

  if (variant === "mobile") return <section className="site-account-menu site-account-menu-mobile" aria-label="마이페이지">
    <h3>마이페이지</h3>
    {content}
  </section>;

  return <details ref={menuRef} className="site-account-menu">
    <summary>마이페이지</summary>
    {content}
  </details>;
}
