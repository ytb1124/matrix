'use client';

import { useLanguage } from "@/components/language-provider";
import { useRef, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { useSiteAuth } from '@/components/site-auth-provider';
import { accountAuthError, authCallbackUrl, kakaoAuthUrl } from '@/lib/account-auth';
import { copy } from '../content/copy';
import type { IntroLinks } from '../content/links';
import s from '../MatrixIntro.module.css';

export function IntroActions({ links, showExplore = true }: { links: IntroLinks; showExplore?: boolean }) {
  const { href } = useLanguage();
  const { supabase, user, loading } = useSiteAuth();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const inFlight = useRef(false);

  return <>
    {user ? (
      <a className={s.btnPrimary} href="/account">내 프로필 관리하기</a>
    ) : (
      <a
        className={`${s.btnPrimary} ${s.btnKakao}`}
        href="/login?next=%2Faccount"
        aria-disabled={pending || undefined}
        onClick={async (event) => {
          // Keep the login page as a working fallback before auth is ready.
          if (loading || !supabase) return;
          event.preventDefault();
          if (inFlight.current) return;
          inFlight.current = true; setPending(true); setMessage('');
          try {
            window.location.assign(await kakaoAuthUrl(supabase.auth, authCallbackUrl(window.location.origin, href('/account'))));
          } catch (error) { setMessage(accountAuthError(error)); }
          finally { inFlight.current = false; setPending(false); }
        }}
      >
        <MessageCircle width="18" height="18" aria-hidden="true" fill="currentColor" />
        {pending ? '로그인 연결 중…' : '카카오로 로그인하기'}
      </a>
    )}
    {showExplore && <>
    <a className={s.btnGhost} href={links.venues}>{copy.hero.ctaVenues}</a>
    <a className={s.btnGhost} href={links.engineers}>{copy.hero.ctaEngineers}</a>
    </>}
    <p className={s.loginHint}>
      {copy.hero.scrollHint}
    </p>
    {message && <p className={s.loginError} role="alert">{message} <a href="/login?next=%2Faccount">로그인 페이지로 이동</a></p>}
  </>;
}
