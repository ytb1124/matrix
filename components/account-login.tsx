"use client";

import { useEffect, useRef, useState } from "react";
import { MessageCircle } from "lucide-react";
import { useSiteAuth } from "@/components/site-auth-provider";
import { accountAuthError, authCallbackUrl, kakaoAuthUrl, safeAuthNext } from "@/lib/account-auth";
import { useLanguage } from "@/components/language-provider";

export function AccountLogin({ next = "/" }: { next?: string }) {
  const { href } = useLanguage();
  const { supabase, user, loading, authError } = useSiteAuth();
  const [pending, setPending] = useState(false);
  const inFlight = useRef(false);
  const [email, setEmail] = useState("");
  const [sentEmail, setSentEmail] = useState("");
  const [message, setMessage] = useState("");
  const [retryAt, setRetryAt] = useState(0);
  const [remaining, setRemaining] = useState(0);
  useEffect(() => {
    if (!retryAt) return;
    const tick = () => setRemaining(Math.max(0, Math.ceil((retryAt - Date.now()) / 1000)));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [retryAt]);
  if (loading) return <p role="status">로그인 상태를 확인하고 있습니다.</p>;
  if (!supabase) return <p role="alert">로그인 연결 설정이 필요합니다.</p>;
  if (user) return <div className="account-signed-in"><p>{user.name}님으로 로그인했습니다.</p><a href={safeAuthNext(next)}>계속하기 →</a></div>;
  return <div className="account-login">
    <button type="button" className="kakao-button" disabled={pending} onClick={async () => {
      if (inFlight.current) return;
      inFlight.current = true; setPending(true); setMessage("");
      try {
        const url = await kakaoAuthUrl(supabase.auth, authCallbackUrl(window.location.origin, href(next)));
        window.location.assign(url);
      } catch (error) { setMessage(accountAuthError(error)); }
      finally { inFlight.current = false; setPending(false); }
    }}><MessageCircle aria-hidden="true" fill="currentColor" />{pending ? "로그인 연결 중…" : "카카오로 로그인"}</button>
    <p className="account-help">카카오 계정으로 로그인하고 엔지니어 프로필도 관리하세요.</p>
    <details className="account-email">
      <summary>이메일로 가입한 기존 회원</summary>
      <p>기존 이메일로 로그인한 후 내 계정에서 카카오를 연결하면 같은 프로필을 계속 사용할 수 있습니다.</p>
      <form onSubmit={async (event) => {
        event.preventDefault();
        if (inFlight.current || Date.now() < retryAt) return;
        inFlight.current = true; setPending(true); setMessage(""); setSentEmail("");
        const normalizedEmail = email.trim();
        try {
          const { error } = await supabase.auth.signInWithOtp({ email: normalizedEmail, options: { shouldCreateUser: false, emailRedirectTo: authCallbackUrl(window.location.origin, href(next)) } });
          if (error) {
            if (error.status === 429) setRetryAt(Date.now() + 60_000);
            setMessage(accountAuthError(error));
          } else { setSentEmail(normalizedEmail); setRetryAt(Date.now() + 60_000); }
        } catch (error) { setMessage(accountAuthError(error)); }
        finally { inFlight.current = false; setPending(false); }
      }}>
        <label className="ep-field">등록 이메일<input type="email" autoComplete="email" placeholder="name@example.com" required disabled={pending} value={email} onChange={(event) => setEmail(event.target.value)} /></label>
        <button type="submit" className="account-email-button" disabled={pending || remaining > 0}>{pending ? "요청 중…" : remaining > 0 ? `${remaining}초 후 다시 받기` : "이메일 로그인 링크 받기"}</button>
      </form>
      {sentEmail && <p role="status">{sentEmail} 주소로 보낸 링크를 확인해 주세요. 스팸함도 확인해 주세요.</p>}
    </details>
    {(message || authError) && <p className="account-message" role="alert">{message || authError}</p>}
  </div>;
}
