import { PublicDataLanguage } from "@/components/public-data-language";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Calculator, FileText, Search } from "lucide-react";
import { resourceCategories, resourceSiteCount } from "@/lib/resource-sites";
import { requestLanguage } from "@/lib/localized-metadata";
import { externalAudioTools, getAudioToolkit, planningTools } from "@/lib/audio-toolkit";
import { PublicImage } from "@/components/public-image";
import { ResourceCategoryNav } from "@/components/resource-category-nav";
import { CollectionViewToggle } from "@/components/collection-view-toggle";
import { ToolkitAccess, ToolkitAction } from "@/components/toolkit-access";
import { MarketplaceHeader } from "@/components/marketplace/header";
import styles from "./resource-directory.module.css";

function directoryMatcher(query: string, translate: (text: string) => string) {
  const words = query.normalize("NFKC").toLowerCase().split(/\s+/).filter(Boolean);
  return (...fields: (string | undefined)[]) => {
    if (!words.length) return true;
    const text = fields.flatMap(field => field ? [field, translate(field)] : []).join(" ").normalize("NFKC").toLowerCase();
    return words.every(word => text.includes(word));
  };
}

function DirectorySearch({ kind, query }: { kind: "resources" | "toolkit"; query: string }) {
  const label = kind === "toolkit" ? "오디오 도구 검색" : "추천 사이트 검색";
  const placeholder = kind === "toolkit" ? "도구 이름 또는 기능으로 검색" : "사이트 이름 또는 분류로 검색";
  return <MarketplaceHeader active={kind}>
    <form className={`market-search ${styles.searchForm}`} role="search" aria-label={label} action={`/${kind}`} method="get">
      <button type="submit" aria-label="검색"><Search aria-hidden="true" /></button>
      <input key={query} type="search" name="q" aria-label={label} placeholder={placeholder} defaultValue={query} maxLength={100} />
    </form>
  </MarketplaceHeader>;
}

export async function ResourceDirectory({ kind, search }: { kind: "resources" | "toolkit"; search?: string | string[] }) {
  const query = (Array.isArray(search) ? search[0] : search)?.slice(0, 100).trim() ?? "";
  const { locale, t } = await requestLanguage();
  const matches = directoryMatcher(query, t);
  const header = <DirectorySearch kind={kind} query={query} />;
  if (kind === "resources") return <>{header}<ResourceSites query={query} matches={matches} /></>;

  const planning = planningTools.filter(tool => matches(tool.name, tool.description, "공연 준비"));
  const tools = (await getAudioToolkit()).filter(tool => matches(tool.name, tool.subtitle, tool.description, tool.developerName, "MATRIX 제작 도구"));
  const external = externalAudioTools.filter(tool => matches(tool.name, tool.description, tool.provider, tool.environment, "외부 도구"));
  const toolCount = planning.length + tools.length + external.length;
  return (
    <>{header}
    <PublicDataLanguage data={tools.map(tool => tool.developerName)}><ToolkitAccess><main className={styles.directory} id="resources-top">
      <header className={styles.heading}>
        <h1>Audio Toolkit</h1>
        <p className={styles.intro}>MATRIX 제작 도구와 라이더 작성, 음향 측정, 공연·예배 운영에 쓰는 외부 도구를 모았습니다.</p>
        <div className={styles.summary}>
          <strong>{`${toolCount}개 도구`}</strong>
          {query && <Link className={styles.clearSearch} href="/toolkit">검색 초기화</Link>}
          <span>외부 링크는 새 탭에서 열립니다 <ArrowUpRight aria-hidden="true" /></span><CollectionViewToggle />
        </div>
      </header>
        {toolCount === 0 ? <p className={styles.emptySearch}>검색 결과가 없습니다.</p> :
        <div className={styles.sections}>
          {planning.length > 0 && <section id="performance-planning" aria-labelledby="performance-planning-title" className={styles.section}>
            <header className={styles.sectionHeading}><h2 id="performance-planning-title">공연 준비 <small>{planning.length}</small></h2></header>
            <ul className={`${styles.siteList} ${styles.planningList}`}>{planning.map(tool => <li key={tool.href} className={styles.site}>
              <div className={styles.siteInfo}><h3>{tool.name}</h3><p>{tool.description}</p></div>
              <ToolkitAction href={tool.href} className={styles.visit} label={`${tool.name} 시작하기`}>시작하기 <ArrowRight aria-hidden="true" /></ToolkitAction>
            </li>)}</ul>
          </section>}
          {tools.length > 0 && <section id="audio-toolkit" aria-labelledby="audio-toolkit-title" className={styles.toolkit}>
            <header className={styles.sectionHeading}><h2 id="audio-toolkit-title">MATRIX 제작 도구 <small>{tools.length}</small></h2></header>
            <ul className={styles.toolList}>
              {tools.map(tool => {
                const cardId = `tool-${tool.id}`;
                const returnTo = `/toolkit#${cardId}`;
                const tutorialHref = typeof tool.tutorialHref === "string" ? tool.tutorialHref : tool.tutorialHref?.[locale];
                const overviewLabel = `${tool.name} 소개 (새 탭)`;
                const thumbnail = <PublicImage src={tool.thumbnail} alt="" width={1280} height={720} sizes="(max-width: 600px) 100vw, (max-width: 1179px) 50vw, 400px" />;
                const actions = (tool.href || tool.overviewHref || tool.downloadHref) && (
                  <div className={styles.toolActions}>
                    {tool.overviewHref && <a href={tool.overviewHref} target="_blank" rel="noopener noreferrer" className={styles.toolDownload} aria-label={overviewLabel}>소개 보기<ArrowUpRight aria-hidden="true" /></a>}
                    {tool.href && (tool.downloadHref
                      ? <a href={tool.href} target="_blank" rel="noopener noreferrer" className={styles.toolLaunch} aria-label={overviewLabel}>소개 보기<ArrowUpRight aria-hidden="true" /></a>
                      : <ToolkitAction href={tool.href} returnTo={returnTo} className={styles.toolLaunch} label={`${tool.name} 실행`} newTab>실행하기<ArrowUpRight aria-hidden="true" /></ToolkitAction>)}
                    {tool.downloadHref && <ToolkitAction href={tool.downloadHref} returnTo={returnTo} className={styles.toolDownload} label={`${tool.name} 다운로드`} newTab>다운로드<ArrowUpRight aria-hidden="true" /></ToolkitAction>}
                  </div>
                );

                return (
                  <li id={cardId} key={tool.id} className={`${styles.toolCard} market-venue-card`}>
                    <div className={`market-card-photo ${styles.toolPhoto}`}>
                      {!tool.href ? thumbnail : tool.downloadHref
                        ? <a href={tool.href} target="_blank" rel="noopener noreferrer" aria-label={overviewLabel}>{thumbnail}</a>
                        : <ToolkitAction href={tool.href} returnTo={returnTo} label={`${tool.name} 실행`} newTab>{thumbnail}</ToolkitAction>}
                    </div>
                    <div className={`${styles.toolCopy} market-card-copy`}>
                      <div className={styles.toolHeading}>
                        <div>
                          <h3>{tool.name}</h3>
                          {tool.subtitle && <small className={styles.toolSubtitle}>{tool.subtitle}</small>}
                        </div>
                        {tutorialHref && actions}
                      </div>
                      <div className={styles.toolDescription}>
                        <p>{tool.description}</p>
                        {tutorialHref && <a href={tutorialHref} target="_blank" rel="noopener noreferrer" className={styles.toolTutorial}>튜토리얼 동영상 보기 <ArrowUpRight aria-hidden="true" /></a>}
                      </div>
                      <div className={styles.toolFooter}>
                        <div className={styles.toolDeveloper}>
                          <span>개발자</span>
                          {tool.developerHref
                            ? <a href={tool.developerHref} aria-label={`${tool.developerName} 엔지니어 프로필`}>{tool.developerName}<ArrowRight aria-hidden="true" /></a>
                            : <strong>{tool.developerName}</strong>}
                        </div>
                        {!tutorialHref && actions}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>}
          {external.length > 0 && <section id="external-audio-tools" aria-labelledby="external-audio-tools-title" className={styles.section}>
            <header className={styles.sectionHeading}>
              <h2 id="external-audio-tools-title">외부 도구 <small>{external.length}</small></h2>
            </header>
            <ul className={styles.siteList}>
              {external.map(tool => (
                <li key={tool.id} className={styles.site}>
                  <div className={styles.siteInfo}>
                    <h3>{tool.name}</h3>
                    <p>{tool.description}</p>
                    <small className={styles.note}>{tool.environment}</small>
                    <small className={styles.note}>제공 {tool.provider}</small>
                  </div>
                  <a href={tool.href} target="_blank" rel="noopener noreferrer" className={styles.visit} aria-label={`${tool.name} 공식 사이트 (새 탭)`}>공식 사이트 <ArrowUpRight aria-hidden="true" /></a>
                </li>
              ))}
            </ul>
          </section>}
          <a href="#resources-top" className={styles.backToTop}>맨 위로 <ArrowUpRight aria-hidden="true" /></a>
        </div>}
    </main></ToolkitAccess></PublicDataLanguage>
    </>
  );
}

function ResourceSites({ query, matches }: { query: string; matches: ReturnType<typeof directoryMatcher> }) {
  const categories = resourceCategories.map(category => ({
    ...category,
    sites: category.sites.filter(site => matches(category.title, site.name, site.destination, site.note, site.extraLink?.label)),
  })).filter(category => category.sites.length > 0);
  const siteCount = categories.reduce((count, category) => count + category.sites.length, 0);
  return (
    <>
      {!query && <ResourceCategoryNav />}
      <main className={`${styles.directory} ${styles.sitesDirectory}`} id="resources-top">
        <header className={styles.heading}>
          <h1>추천 사이트</h1>
          <p className={styles.intro}>공연 일정, 악기 렌탈, 합주실, 음악 칼럼 등 공연 준비에 필요한 사이트를 모았습니다.</p>
          <div className={styles.summary}>
            <strong>{`${categories.length}개 분류 · ${siteCount}개 사이트`}</strong>
            {query && <Link className={styles.clearSearch} href="/resources">검색 초기화</Link>}
            <span>외부 링크는 새 탭에서 열립니다 <ArrowUpRight aria-hidden="true" /></span>
            <CollectionViewToggle />
          </div>
        </header>
        {siteCount === 0 && <p className={styles.emptySearch}>검색 결과가 없습니다.</p>}
        <div className={query ? styles.sections : styles.siteSections}>
          {categories.map((category) => (
            <section key={category.id} id={category.id} aria-labelledby={`${category.id}-title`} className={styles.section}>
              <header className={styles.sectionHeading}>
                <h2 id={`${category.id}-title`}>{category.title} <small>{category.sites.length}</small></h2>
              </header>
              <ul className={styles.siteList}>
                {category.sites.map((site) => (
                  <li key={site.href} className={styles.site}>
                    <div className={styles.siteInfo}>
                      <h3>{site.name}</h3>
                      <p>{site.destination}</p>
                      {site.note && <small className={styles.note}>{site.note}</small>}
                      {site.extraLink && <a className={styles.extraLink} href={site.extraLink.href} target="_blank" rel="noopener noreferrer" aria-label={`${site.extraLink.label} (새 탭)`}>{site.extraLink.label} <ArrowUpRight aria-hidden="true" /></a>}
                    </div>
                    <a href={site.href} target="_blank" rel="noopener noreferrer" className={styles.visit} aria-label={`${site.name} — ${site.destination} (새 탭)`}>바로가기 <ArrowUpRight aria-hidden="true" /></a>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </main>
    </>
  );
}

const planningPreviews = {
  "/tools/rider": { icon: FileText, description: "무대 배치도와 인풋 리스트를 정리하고 팀원과 공유하세요." },
  "/tools/break-even": { icon: Calculator, description: "제작비와 티켓 가격을 넣고 필요한 관객 수를 계산하세요." },
} satisfies Record<(typeof planningTools)[number]["href"], { icon: typeof FileText; description: string }>;

export function ResourcePreview() {
  return (
    <div id="resources-preview" className={styles.preview}>
      <div className={styles.previewGrid}>
        <section className={styles.previewPanel} aria-labelledby="toolkit-preview-title">
          <header className={styles.previewHeading}>
            <h2 id="toolkit-preview-title">Audio Toolkit</h2>
            <Link href="/toolkit" className={styles.previewAll}>Audio Toolkit 보기 <ArrowRight aria-hidden="true" /></Link>
          </header>
          <p className={styles.previewIntro}>공연 준비, 음향 측정, 현장 운영에 쓰는 도구를 모았습니다.</p>
          <ToolkitAccess><ul className={styles.previewTools}>
            {planningTools.map(tool => {
              const { icon: Icon, description } = planningPreviews[tool.href];
              return (
                <li key={tool.href}>
                  <ToolkitAction href={tool.href} label={`${tool.name} 시작하기`} className={styles.previewTool}>
                    <Icon className={styles.previewToolIcon} aria-hidden="true" />
                    <div><strong>{tool.name}</strong><p>{description}</p></div>
                    <ArrowRight className={styles.previewArrow} aria-hidden="true" />
                  </ToolkitAction>
                </li>
              );
            })}
          </ul></ToolkitAccess>
        </section>
        <section className={styles.previewPanel} aria-labelledby="resource-preview-title">
          <header className={styles.previewHeading}>
            <h2 id="resource-preview-title">추천 사이트</h2>
            <Link href="/resources" className={styles.previewAll}>추천 사이트 보기 <ArrowRight aria-hidden="true" /></Link>
          </header>
          <p className={styles.previewIntro}>{`공연 일정, 장비 렌탈, 합주실 등 사이트 ${resourceSiteCount}곳을 분류별로 찾을 수 있습니다.`}</p>
          <ul className={styles.previewCategories}>
            {/* The category panels use CSS :target, so these links use native fragment navigation. */}
            {resourceCategories.map(category => (
              <li key={category.id}>
                <a href={`/resources#${category.id}`} className={styles.previewCategory}>
                  <strong>{category.title}</strong>
                  <small>{`${category.sites.length}개 사이트`}</small>
                  <ArrowRight className={styles.previewArrow} aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
