// 서비스 이해 구간: 공연장 탐색 · 기술 조건 비교 · 엔지니어 탐색.
// 공개 등록 데이터는 서버에서 전달합니다. 선택한 항목은 3D 격자의 칸으로 표시됩니다.
import { ContentDictionary } from "@/components/language-provider";
import { Suspense, use, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { copy } from '../content/copy';
import type { IntroLinks } from '../content/links';
import {
  specKeys, specLabels, roleKey, sizeBands,
  type IntroData, type IntroVenueSpecs, type SpecValue, type Status,
} from '../content/data';
import { Arrow } from './Hero';
import { IntroPhoto } from '../components/IntroPhoto';
import s from '../MatrixIntro.module.css';

type TabKey = 'venues' | 'specs' | 'engineers';
const tabs: { key: TabKey; label: string; hint: string }[] = [
  { key: 'venues', label: '공연장 탐색', hint: '지역과 규모로 좁혀 보기' },
  { key: 'specs', label: '기술 조건 비교', hint: '같은 항목으로 나란히 보기' },
  { key: 'engineers', label: '엔지니어 탐색', hint: '역할과 장르로 찾아보기' },
];

const statusLabel: Record<Status, string> = { provided: '등록 정보', unknown: '미확인' };

interface Props {
  data: Promise<IntroData>;
  links: IntroLinks;
  onFocus: (cells: number[] | null) => void;
}

export function Explore(props: Props) {
  const c = copy.explore;
  return (
    <section data-scene="explore" className={`${s.scene} ${s.explore}`} aria-labelledby="mx-explore-title">
      <div className={s.exploreInner}>
        <header className={s.exploreHead}>
          <p className={s.index}>{c.index}</p>
          <h2 id="mx-explore-title" className={s.h2}>
            {c.title.map((l) => <span key={l} className={s.line}>{l}</span>)}
          </h2>
          <p className={s.body}>{c.body}</p>
        </header>
        <Suspense fallback={(
          <div className={s.demo} data-no-ripple>
            <div className={s.panel}>
              <p className={s.empty} role="status">공연장과 엔지니어 정보를 불러오는 중입니다.</p>
              <div className={s.panelFoot}>
                <a className={s.textBtn} href={props.links.venues}>전체 공연장 보기 <Arrow /></a>
                <a className={s.textBtn} href={props.links.engineers}>전체 엔지니어 목록 보기 <Arrow /></a>
              </div>
            </div>
          </div>
        )}>
          <LocalizedExploreDemo {...props} />
        </Suspense>
      </div>
    </section>
  );
}

function LocalizedExploreDemo(props: Props) {
  const { translations } = use(props.data);
  return translations ? <ContentDictionary dictionary={translations}><ExploreDemo {...props} /></ContentDictionary> : <ExploreDemo {...props} />;
}

function ExploreDemo({ data, links, onFocus }: Props) {
  const { venues, engineers, venuesAvailable, engineersAvailable } = use(data);
  const areas = useMemo(() => [...new Set(venues.map((v) => v.area))], [venues]);
  const roles = useMemo(() => [...new Map(engineers.flatMap((e) => e.roles).map((role) => [roleKey(role), role])).values()], [engineers]);
  const c = copy.explore;
  const [tab, setTab] = useState<TabKey>('venues');
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // 탭별 상태
  const [areaSel, setAreaSel] = useState<Set<string>>(new Set());
  const [band, setBand] = useState<(typeof sizeBands)[number]['key']>('all');
  const [venueSel, setVenueSel] = useState<string | null>(venues[0]?.id ?? null);
  const [compare, setCompare] = useState<[string, string]>([venues[0]?.id ?? '', venues[1]?.id ?? venues[0]?.id ?? '']);
  const [comparison, setComparison] = useState<{ query: string; specs: Record<string, IntroVenueSpecs> | null } | null>(null);
  const [comparisonAttempt, setComparisonAttempt] = useState(0);
  const [roleSel, setRoleSel] = useState<string | null>(null);
  const [engSel, setEngSel] = useState<string | null>(null);
  const [hoverCells, setHoverCells] = useState<number[] | null>(null);

  const filtered = useMemo(
    () =>
      venues.filter(
        (v) => (areaSel.size === 0 || areaSel.has(v.area)) && sizeBands.find((b) => b.key === band)!.test(v),
      ),
    [venues, areaSel, band],
  );
  const engs = useMemo(() => engineers.filter((e) => !roleSel || e.roles.some((role) => roleKey(role) === roleKey(roleSel))), [engineers, roleSel]);

  const previewVenues = useMemo(() => filtered.slice(0, 4), [filtered]);
  const selectedVenue = previewVenues.find((v) => v.id === venueSel) ?? previewVenues[0] ?? null;
  const selectedEngineer = engs.find((e) => e.id === engSel) ?? null;
  const compared = compare.map((id) => venues.find((v) => v.id === id));
  const comparisonQuery = new URLSearchParams([...new Set(compare.filter(Boolean))].sort().map(id => ['id', id])).toString();
  const specs = comparison?.query === comparisonQuery ? comparison.specs : undefined;

  useEffect(() => {
    if (tab !== 'specs' || !comparisonQuery) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      controller.abort();
      setComparison({ query: comparisonQuery, specs: null });
    }, 10000);
    fetch(`/api/intro/venue-specs?${comparisonQuery}`, { signal: controller.signal })
      .then(async response => response.ok ? await response.json() as Record<string, IntroVenueSpecs> : null)
      .catch(() => null)
      .then(specs => {
        window.clearTimeout(timeout);
        if (!controller.signal.aborted) setComparison({ query: comparisonQuery, specs });
      });
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [tab, comparisonQuery, comparisonAttempt]);

  // 현재 선택 → 3D 격자의 칸
  const selectedCells = useMemo(() => {
    if (tab === 'venues') return selectedVenue?.cells ?? null;
    if (tab === 'specs') return compare.flatMap((id) => venues.find((v) => v.id === id)?.cells ?? []);
    const sel = engs.find((e) => e.id === engSel);
    return sel ? sel.cells : engs.flatMap((e) => e.cells);
  }, [tab, selectedVenue, venues, compare, engs, engSel]);

  useEffect(() => onFocus(hoverCells ?? selectedCells), [hoverCells, selectedCells, onFocus]);

  const onTabKey = (e: KeyboardEvent, i: number) => {
    const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!dir && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + dir + tabs.length) % tabs.length;
    setTab(tabs[next].key);
    tabRefs.current[next]?.focus();
  };

  const toggleArea = (a: string) =>
    setAreaSel((prev) => {
      const next = new Set(prev);
      if (next.has(a)) next.delete(a);
      else next.add(a);
      return next;
    });

  return (
    <div className={s.demo} data-no-ripple>
      <div className={s.demoTop}>
        <div role="tablist" aria-label="MATRIX 등록 정보 탐색" className={s.tabs}>
          {tabs.map((t, i) => (
            <button
              key={t.key}
              ref={(el) => void (tabRefs.current[i] = el)}
              role="tab"
              id={`mx-tab-${t.key}`}
              aria-controls={`mx-panel-${t.key}`}
              aria-selected={tab === t.key}
              tabIndex={tab === t.key ? 0 : -1}
              className={s.tab}
              onClick={() => setTab(t.key)}
              onKeyDown={(e) => onTabKey(e, i)}
            >
              <span className={s.tabNum}>0{i + 1}</span>
              <span className={s.tabLabel}>{t.label}</span>
              <span className={s.tabHint}>{t.hint}</span>
            </button>
          ))}
        </div>
        <span className={s.demoBadge}>
          {[
            venuesAvailable ? `공연장 ${venues.length}곳` : '',
            engineersAvailable ? `공개 엔지니어 ${engineers.length}명` : '',
          ].filter(Boolean).join(' · ') || '등록 정보'}
        </span>
      </div>

      {tab === 'venues' && (
        <div role="tabpanel" id="mx-panel-venues" aria-labelledby="mx-tab-venues" className={s.panel}>
          <div className={s.filters}>
            <div className={s.filterGroup} role="group" aria-label="지역">
              {areas.map((a) => (
                <button key={a} type="button" className={s.chip} aria-pressed={areaSel.has(a)} onClick={() => toggleArea(a)}>
                  {a}
                </button>
              ))}
            </div>
            <div className={s.filterGroup} role="group" aria-label="규모">
              {sizeBands.map((b) => (
                <button key={b.key} type="button" aria-pressed={band === b.key} className={s.chip} onClick={() => setBand(b.key)}>
                  {b.label}
                </button>
              ))}
            </div>
          </div>
          <ul className={s.rows} aria-live="polite">
            {filtered.length === 0 && <li className={s.empty}>{!venuesAvailable ? '공연장 정보를 불러오지 못했습니다. 전체 목록에서 다시 확인해 주세요.' : venues.length === 0 ? '등록된 공연장이 없습니다.' : '조건에 맞는 공연장이 없습니다. 필터를 바꿔 보세요.'}</li>}
            {previewVenues.map((v) => (
              <li key={v.id}>
                <button
                  type="button"
                  className={s.row}
                  data-kind="venue"
                  aria-pressed={selectedVenue?.id === v.id}
                  onClick={() => setVenueSel(v.id)}
                  onMouseEnter={() => setHoverCells(v.cells)}
                  onMouseLeave={() => setHoverCells(null)}
                >
                  <span className={s.rowIdentity}>
                    <IntroPhoto urls={v.imageUrls} optimizedUrl={v.thumbnailUrl} name={v.name} kind="venue" />
                    <span className={s.rowMain}>
                      <strong>{v.name}</strong>
                      <span className={s.rowMeta}>{v.area}{v.capacityLabel ? ` · ${v.capacityLabel}` : ''}</span>
                    </span>
                  </span>
                  <span className={s.rowSub}>
                    <StatusDot status={v.rental.status} />
                    {v.rental.value ?? '대관 조건 미확인'}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className={s.panelFoot}>
            {selectedVenue && <a className={s.textBtn} href={links.venues}>전체 공연장 보기 <Arrow /></a>}
            <a className={s.textBtn} href={selectedVenue?.href ?? links.venues}>{selectedVenue ? '공연장 상세 보기' : '전체 공연장 보기'} <Arrow /></a>
            <button
              type="button"
              className={s.textBtn}
              disabled={!selectedVenue}
              onClick={() => {
                if (!selectedVenue) return;
                setCompare([selectedVenue.id, venues.find((v) => v.id !== selectedVenue.id)?.id ?? selectedVenue.id]);
                setTab('specs');
              }}
            >
              선택한 공연장의 기술 조건 비교하기 <Arrow />
            </button>
          </div>
        </div>
      )}

      {tab === 'specs' && (
        <div role="tabpanel" id="mx-panel-specs" aria-labelledby="mx-tab-specs" className={s.panel}>
          {!venuesAvailable && <p className={s.empty}>공연장 정보를 불러오지 못했습니다.</p>}
          {venuesAvailable && venues.length === 0 && <p className={s.empty}>등록된 공연장이 없습니다.</p>}
          <div className={s.compareHead}>
            {compare.map((id, ci) => (
              <label key={ci} className={s.selectWrap}>
                {compared[ci] && <IntroPhoto key={compared[ci].id} urls={compared[ci].imageUrls} optimizedUrl={compared[ci].coverUrl} name={compared[ci].name} kind="venue" cover />}
                <span className={s.srOnly}>{ci + 1}번째 비교 공연장</span>
                <select
                  value={id}
                  aria-label={`${ci + 1}번째 비교 공연장`}
                  disabled={venues.length === 0}
                  onChange={(e) => setCompare((prev) => (ci === 0 ? [e.target.value, prev[1]] : [prev[0], e.target.value]))}
                >
                  {venues.length === 0 && <option value="">공연장 정보 없음</option>}
                  {venues.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} · {v.area}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          {comparisonQuery && specs === undefined && <p className={s.empty} role="status">기술 조건을 불러오는 중입니다.</p>}
          {comparisonQuery && specs === null && (
            <div className={s.panelFoot}>
              <p role="status">기술 조건을 불러오지 못했습니다.</p>
              <button className={s.textBtn} type="button" onClick={() => {
                setComparison(null);
                setComparisonAttempt(attempt => attempt + 1);
              }}>다시 불러오기 <Arrow /></button>
            </div>
          )}
          {specs && <div className={s.specTable} role="table" aria-label="등록된 공연장 기술 조건 비교">
            {specKeys.map((k) => (
              <div key={k} role="row" className={s.specRow}>
                <span role="rowheader" className={s.specKey}>{specLabels[k]}</span>
                {compare.map((id, ci) => (
                  <SpecCell key={ci} v={specs[id]?.[k] ?? { status: 'unknown' }} />
                ))}
              </div>
            ))}
          </div>}
          <div className={s.panelFoot}>
            {compared.filter((v, i) => v && compared.findIndex((other) => other?.id === v.id) === i).map((v) => v && <a key={v.id} className={s.textBtn} href={v.href}>{v.name} 상세 <Arrow /></a>)}
          </div>
        </div>
      )}

      {tab === 'engineers' && (
        <div role="tabpanel" id="mx-panel-engineers" aria-labelledby="mx-tab-engineers" className={s.panel}>
          <div className={s.filters}>
            <div className={s.filterGroup} role="group" aria-label="역할">
              <button type="button" aria-pressed={roleSel === null} className={s.chip} onClick={() => setRoleSel(null)}>
                전체
              </button>
              {roles.map((r) => (
                <button key={r} type="button" aria-pressed={roleSel === r} className={s.chip} onClick={() => setRoleSel(r)}>
                  {r}
                </button>
              ))}
            </div>
          </div>
          <ul className={s.rows} aria-live="polite">
            {engs.length === 0 && <li className={s.empty}>{!engineersAvailable ? '엔지니어 정보를 불러오지 못했습니다. 전체 목록에서 다시 확인해 주세요.' : engineers.length === 0 ? '공개 등록된 엔지니어가 없습니다.' : '조건에 맞는 엔지니어가 없습니다.'}</li>}
            {engs.map((e) => (
              <li key={e.id}>
                <button
                  type="button"
                  className={s.row}
                  data-kind="engineer"
                  aria-pressed={engSel === e.id}
                  onClick={() => setEngSel(engSel === e.id ? null : e.id)}
                  onMouseEnter={() => setHoverCells(e.cells)}
                  onMouseLeave={() => setHoverCells(null)}
                >
                  <span className={s.rowIdentity}>
                    <IntroPhoto urls={e.imageUrl ? [e.imageUrl] : []} name={e.name} kind="engineer" />
                    <span className={s.rowMain}>
                      <strong>{e.name}</strong>
                      <span className={s.rowMeta}>{e.roles.join(' · ')}</span>
                    </span>
                  </span>
                  <span className={s.rowSub}>
                    {[e.genres.join(', '), e.note].filter(Boolean).join(' — ')}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className={s.panelFoot}>
            <a className={s.textBtn} href={selectedEngineer?.href ?? links.engineers}>
              {selectedEngineer ? `${selectedEngineer.name} 프로필 보기` : '전체 엔지니어 목록 보기'} <Arrow />
            </a>
          </div>
        </div>
      )}

      <p className={s.scope}>{c.scopeNote}</p>
    </div>
  );
}

function StatusDot({ status }: { status: Status }) {
  return <span className={s.statusDot} data-status={status} title={statusLabel[status]} aria-label={statusLabel[status]} />;
}

function SpecCell({ v }: { v: SpecValue }) {
  if (v.status === 'unknown')
    return (
      <span role="cell" className={s.specCell} data-status="unknown">
        <span className={s.specValue}>비워 둠</span>
        <span className={s.specSource}>미확인 · 추측하지 않습니다</span>
      </span>
    );
  return (
    <span role="cell" className={s.specCell} data-status={v.status}>
      <span className={s.specValue}>{v.value}</span>
      <span className={s.specSource}>
        <StatusDot status={v.status} />
        {[v.source, v.checked].filter(Boolean).join(' · ')}
      </span>
    </span>
  );
}
