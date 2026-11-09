'use client';

import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { X } from 'lucide-react';
import { useSiteAuth } from '@/components/site-auth-provider';
import { createFavoritesStore } from '@/lib/favorites-store';
import { favoriteKey, loadFavorites, writeFavorite, type Favorite, type FavoriteTarget } from '@/lib/favorites';
import { useLanguage } from '@/components/language-provider';

const FavoritesContext = createContext<{
  items: Favorite[]; loading: boolean; error: string;
  isSaved: (target: FavoriteTarget) => boolean;
  isPending: (target: FavoriteTarget) => boolean;
  toggle: (target: FavoriteTarget, name: string) => Promise<void>;
  reload: () => void;
} | null>(null);

export function FavoritesProvider({ children }: { children: React.ReactNode }) {
  const { t } = useLanguage();
  const { supabase, user, loading: authLoading } = useSiteAuth();
  const userId = user?.id ?? null;
  const store = useMemo(() => createFavoritesStore({
    read: (id) => supabase ? loadFavorites(supabase, id) : Promise.reject(new Error('Unavailable')),
    write: (id, target, saved) => supabase ? writeFavorite(supabase, id, target, saved) : Promise.reject(new Error('Unavailable')),
  }), [supabase]);
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  const [notice, setNotice] = useState<{ userId: string; text: string; error: boolean } | null>(null);
  useEffect(() => { store.setOwner(authLoading ? null : userId); }, [store, authLoading, userId]);
  useEffect(() => {
    const refresh = () => { if (document.visibilityState === 'visible') void store.reload(); };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => { window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh); };
  }, [store]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  const ownsState = userId === state.userId;
  const items = ownsState ? state.items : [];
  return <FavoritesContext.Provider value={{
    items,
    loading: authLoading || Boolean(userId && (!ownsState || state.loading)),
    error: ownsState ? state.error : '',
    isSaved: (target) => items.some((item) => favoriteKey(item) === favoriteKey(target)),
    isPending: (target) => ownsState && state.pending.includes(favoriteKey(target)),
    reload: () => { void store.reload(); },
    toggle: async (target, name) => {
      const result = await store.toggle(target);
      if (result && userId) setNotice({ userId, text: result.error || `${t(name)} · ${t(result.saved ? '찜한 목록에 저장했어요.' : '찜을 해제했어요.')}`, error: Boolean(result.error) });
    },
  }}>
    {children}
    {notice && notice.userId === userId && <div className={`favorite-notice${notice.error ? ' is-error' : ''}`} role={notice.error ? 'alert' : 'status'}>
      <span>{notice.text}</span>{!notice.error && <a href="/account/favorites">찜한 목록</a>}
      <button type="button" onClick={() => setNotice(null)} aria-label="알림 닫기"><X size={16} /></button>
    </div>}
  </FavoritesContext.Provider>;
}

export function useFavorites() {
  const context = useContext(FavoritesContext);
  if (!context) throw new Error('FavoritesProvider is required');
  return context;
}
