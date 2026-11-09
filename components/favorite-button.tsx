'use client';

import { useRef, useState } from 'react';
import { Heart, MessageCircle, X } from 'lucide-react';
import { useSiteAuth } from '@/components/site-auth-provider';
import { useFavorites } from '@/components/favorites-provider';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { accountAuthError, authCallbackUrl, kakaoAuthUrl } from '@/lib/account-auth';
import type { FavoriteTarget } from '@/lib/favorites';
import { useLanguage } from '@/components/language-provider';

export function FavoriteButton({ kind, id, name, inline = false }: FavoriteTarget & { name: string; inline?: boolean }) {
  const { t } = useLanguage();
  const { user, supabase, loading: authLoading } = useSiteAuth();
  const favorites = useFavorites();
  const target = { kind, id };
  const saved = favorites.isSaved(target);
  const busy = favorites.isPending(target);
  const trigger = useRef<HTMLButtonElement>(null);
  const inFlight = useRef(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [loginPending, setLoginPending] = useState(false);
  const [error, setError] = useState('');
  return <>
    <button
      ref={trigger}
      type="button"
      className={`favorite-button${inline ? ' is-inline' : ''}${saved ? ' is-saved' : ''}`}
      aria-label={`${t(name)} ${t(saved ? '찜 해제' : '찜하기')}`}
      aria-pressed={saved}
      aria-busy={busy || undefined}
      disabled={authLoading || favorites.loading || busy}
      onClick={(event) => {
        event.stopPropagation();
        if (!user) { setError(''); setLoginOpen(true); }
        else void favorites.toggle(target, name);
      }}
    >
      <Heart aria-hidden="true" />{inline && <span>{saved ? '찜 해제' : '찜하기'}</span>}
    </button>
    <Dialog open={loginOpen} onOpenChange={setLoginOpen}>
      <DialogContent className="favorite-login-dialog" showCloseButton={false} onCloseAutoFocus={(event) => { event.preventDefault(); trigger.current?.focus(); }}>
        <DialogClose className="favorite-login-close" aria-label={t("로그인 안내 닫기")}><X size={20} /></DialogClose>
        <Heart className="favorite-login-heart" aria-hidden="true" />
        <DialogTitle>마음에 드는 곳과 사람을 한곳에</DialogTitle>
        <DialogDescription>카카오로 로그인하면 공연장과 엔지니어를 찜하고, ‘내 계정’에서 다시 볼 수 있어요.</DialogDescription>
        <a className="favorite-login-kakao" href="/login" aria-disabled={loginPending || undefined} onClick={async (event) => {
          const next = window.location.pathname + window.location.search + window.location.hash;
          event.currentTarget.href = `/login?${new URLSearchParams({ next })}`;
          if (!supabase) return;
          event.preventDefault();
          if (inFlight.current) return;
          inFlight.current = true; setLoginPending(true); setError('');
          try { window.location.assign(await kakaoAuthUrl(supabase.auth, authCallbackUrl(window.location.origin, next))); }
          catch (reason) { setError(accountAuthError(reason)); }
          finally { inFlight.current = false; setLoginPending(false); }
        }}><MessageCircle size={19} fill="currentColor" aria-hidden="true" />{loginPending ? '로그인 연결 중…' : '카카오로 로그인하기'}</a>
        <p className="favorite-login-help">로그인 후 하트를 눌러 찜해 주세요.</p>
        {error && <p role="alert" className="favorite-login-error">{error}</p>}
      </DialogContent>
    </Dialog>
  </>;
}
