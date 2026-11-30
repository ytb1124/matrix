'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Heart } from 'lucide-react';
import { useSiteAuth } from '@/components/site-auth-provider';
import { useFavorites } from '@/components/favorites-provider';
import { FavoriteButton } from '@/components/favorite-button';
import { AccountLogin } from '@/components/account-login';
import { MarketplaceVenueCard } from '@/components/marketplace/venue-card';
import { EngineerCard } from '@/components/engineer-directory';
import { CollectionViewToggle } from '@/components/collection-view-toggle';
import type { EngineerDirectoryEntry } from '@/lib/engineer-directory-entry';
import type { VenueSummary } from '@/lib/venue-data';
import type { FavoriteKind } from '@/lib/favorites';

export function FavoritesList({ venues, engineers, year }: { venues: VenueSummary[]; engineers: EngineerDirectoryEntry[]; year: number }) {
  const { user, loading: authLoading } = useSiteAuth();
  const { items, loading, error, reload } = useFavorites();
  const [tab, setTab] = useState<FavoriteKind>('venue');
  const visible = items.filter((item) => item.kind === tab);
  const count = (kind: FavoriteKind) => items.filter((item) => item.kind === kind).length;
  return <main className="favorites-main" data-collection>
    <header className="favorites-heading">
      <p>MY MATRIX</p><h1>찜한 목록</h1>
      <span>다음 공연을 함께할 공간과 사람, 마음에 들면 하트로 저장해 두세요.</span>
    </header>
    {authLoading ? <p className="favorites-loading" role="status">로그인 상태를 확인하고 있어요.</p> : !user ? (
      <section className="favorites-signin"><Heart size={32} aria-hidden="true" /><h2>마음에 드는 곳과 사람을 모아보세요.</h2><p>카카오로 로그인하면 찜한 목록이 내 계정에 저장됩니다.</p><AccountLogin next="/account/favorites" /></section>
    ) : <>
      <div className="favorites-view-bar">
        <div className="favorites-tabs" role="tablist" aria-label="찜한 목록 종류" onKeyDown={(event) => {
          if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
          event.preventDefault();
          const next = event.key === 'Home' ? 'venue' : event.key === 'End' ? 'engineer' : tab === 'venue' ? 'engineer' : 'venue';
          setTab(next);
          event.currentTarget.querySelector<HTMLButtonElement>(`#favorite-tab-${next}`)?.focus();
        }}>
          {(['venue', 'engineer'] as const).map((kind) => <button type="button" role="tab" id={`favorite-tab-${kind}`} aria-controls="favorite-panel" aria-selected={tab === kind} tabIndex={tab === kind ? 0 : -1} key={kind} onClick={() => setTab(kind)}>{kind === 'venue' ? '공연장' : '엔지니어'} <span>{loading ? '…' : count(kind)}</span></button>)}
        </div>
        <CollectionViewToggle />
      </div>
      {error && <div className="favorites-error" role="alert"><p>{error}</p><button type="button" onClick={reload}>다시 불러오기</button></div>}
      <section id="favorite-panel" role="tabpanel" aria-labelledby={`favorite-tab-${tab}`} tabIndex={0} aria-busy={loading}>
        {loading ? <p className="favorites-loading" role="status">찜한 목록을 불러오고 있어요.</p> : !visible.length && !error ? (
          <div className="favorites-empty"><Heart size={36} aria-hidden="true" /><h2>아직 찜한 {tab === 'venue' ? '공연장이' : '엔지니어가'} 없어요.</h2><p>사진 위의 하트를 눌러 나만의 목록을 만들어 보세요.</p><a href={tab === 'venue' ? '/venues' : '/engineers'}>{tab === 'venue' ? '공연장 둘러보기' : '엔지니어 둘러보기'} <ArrowRight size={16} aria-hidden="true" /></a></div>
        ) : <div className="market-card-grid favorites-grid">
          {visible.map((item) => {
            if (item.kind === 'venue') {
              const venue = venues.find((entry) => entry.id === item.id);
              if (venue) return <MarketplaceVenueCard key={item.id} venue={venue} day="weekday" />;
            } else {
              const engineer = engineers.find((entry) => entry.id === item.id);
              if (engineer) return <EngineerCard key={item.id} engineer={engineer} year={year} />;
            }
            return <article key={item.id} className="favorite-unavailable"><Heart aria-hidden="true" /><h2>현재 볼 수 없는 {item.kind === 'venue' ? '공연장' : '엔지니어'}</h2><p>공개 상태가 변경되었어요.</p><FavoriteButton kind={item.kind} id={item.id} name="공개가 종료된 항목" inline /></article>;
          })}
        </div>}
      </section>
      <footer className="favorites-explore"><Link href="/venues">공연장 더 둘러보기 <ArrowRight size={15} aria-hidden="true" /></Link><Link href="/engineers">엔지니어 더 둘러보기 <ArrowRight size={15} aria-hidden="true" /></Link></footer>
    </>}
  </main>;
}
