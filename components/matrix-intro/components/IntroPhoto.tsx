/* eslint-disable @next/next/no-img-element */
import { useState } from 'react';
import { Music2, UserRound } from 'lucide-react';
import s from '../MatrixIntro.module.css';

interface Props {
  urls: string[];
  name: string;
  kind: 'venue' | 'engineer';
  cover?: boolean;
  optimizedUrl?: string;
}

/** Real registered photos only; try the next venue photo when one fails. */
export function IntroPhoto({ urls, name, kind, cover = false, optimizedUrl }: Props) {
  const [failed, setFailed] = useState<string[]>([]);
  const src = optimizedUrl && !failed.includes(optimizedUrl)
    ? optimizedUrl
    : urls.find((url) => !failed.includes(url));
  const Icon = kind === 'venue' ? Music2 : UserRound;
  return (
    <span className={`${s.photo} ${cover ? s.photoCover : ''}`} data-kind={kind}>
      {src ? (
        <img
          src={src}
          alt={`${name} ${kind === 'venue' ? '공연장' : '프로필'} 사진`}
          width={cover ? 240 : kind === 'venue' ? 72 : 52}
          height={cover ? kind === 'engineer' ? 240 : 96 : 52}
          loading="lazy"
          decoding="async"
          onError={() => setFailed((current) => current.includes(src) ? current : [...current, src])}
        />
      ) : (
        <span className={s.photoFallback} role="img" aria-label={`${name} 사진 없음`}>
          <Icon aria-hidden="true" />
          {kind === 'venue' && <small>사진 없음</small>}
        </span>
      )}
    </span>
  );
}
