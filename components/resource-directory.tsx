import { PublicDataLanguage } from "@/components/public-data-language";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, AudioLines } from "lucide-react";
import { resourceCategories, resourceSiteCount } from "@/lib/resource-sites";
import { audioToolCount, externalAudioTools, getAudioToolkit, planningTools } from "@/lib/audio-toolkit";
import { PublicImage } from "@/components/public-image";
import { ResourceCategoryNav } from "@/components/resource-category-nav";
import { CollectionViewToggle } from "@/components/collection-view-toggle";
import styles from "./resource-directory.module.css";

export async function ResourceDirectory({ kind = "sites" }: { kind?: "sites" | "toolkit" }) {
  if (kind === "sites") return <ResourceSites />;

  const tools = await getAudioToolkit();
  return (
    <PublicDataLanguage data={tools.map(tool => tool.developerName)}><main className={styles.directory} id="resources-top">
      <header className={styles.heading}>
        <h1>Audio Toolkit</h1>
        <p className={styles.intro}>MATRIX 제작 도구와 라이더 작성, 음향 측정, 공연·예배 운영에 쓰는 외부 도구를 모았습니다.</p>
        <div className={styles.summary}><strong>{`${audioToolCount}개 도구`}</strong><span>외부 링크는 새 탭에서 열립니다 <ArrowUpRight aria-hidden="true" /></span><CollectionViewToggle /></div>
      </header>
        <div className={styles.sections}>
          <section id="performance-planning" aria-labelledby="performance-planning-title" className={styles.section}>
            <header className={styles.sectionHeading}><h2 id="performance-planning-title">공연 준비 <small>{planningTools.length}</small></h2></header>
            <ul className={`${styles.siteList} ${styles.planningList}`}>{planningTools.map(tool => <li key={tool.href} className={styles.site}>
              <div className={styles.siteInfo}><h3>{tool.name}</h3><p>{tool.description}</p></div>
              <Link href={tool.href} className={styles.visit} aria-label={`${tool.name} 시작하기`}>시작하기 <ArrowRight aria-hidden="true" /></Link>
            </li>)}</ul>
          </section>
          <section id="audio-toolkit" aria-labelledby="audio-toolkit-title" className={styles.toolkit}>
            <header className={styles.sectionHeading}><h2 id="audio-toolkit-title">MATRIX 제작 도구 <small>{tools.length}</small></h2></header>
            <ul className={styles.toolList}>
              {tools.map(tool => <li key={tool.id} className={`${styles.toolCard} market-venue-card`}>
                <div className={`market-card-photo ${styles.toolPhoto}`}><a href={tool.href} target="_blank" rel="noopener noreferrer" aria-label={tool.downloadHref ? `${tool.name} 소개 (새 탭)` : `${tool.name} 실행 (새 탭)`}><PublicImage src={tool.thumbnail} alt="" width={1280} height={720} sizes="(max-width: 600px) 100vw, (max-width: 1179px) 50vw, 400px" /></a></div>
                <div className={`${styles.toolCopy} market-card-copy`}>
                <div className={styles.toolHeading}>
                  <div>
                    <h3>{tool.name}</h3>
                    {tool.subtitle && <small className={styles.toolSubtitle}>{tool.subtitle}</small>}
                  </div>
                  {tool.tutorialHref && (
                    <a href={tool.tutorialHref} target="_blank" rel="noopener noreferrer" className={styles.toolTutorial}>
                      튜토리얼 동영상 보기 <ArrowUpRight aria-hidden="true" />
                    </a>
                  )}
                  {tool.demoHrefs && <div className={styles.toolActions}>
                    {tool.demoHrefs.map((href, index) => (
                      <a key={href} href={href} target="_blank" rel="noopener noreferrer" className={styles.toolTutorial}>
                        Demo {index + 1}<ArrowUpRight aria-hidden="true" />
                      </a>
                    ))}
                  </div>}
                </div>
                <p>{tool.description}</p>
                <div className={styles.toolFooter}>
                <div className={styles.toolDeveloper}><span>개발자</span>{tool.developerHref ? <a href={tool.developerHref} aria-label={`${tool.developerName} 엔지니어 프로필`}>{tool.developerName}<ArrowRight aria-hidden="true" /></a> : <strong>{tool.developerName}</strong>}</div>
                <div className={styles.toolActions}>
                  <a href={tool.href} target="_blank" rel="noopener noreferrer" className={styles.toolLaunch} aria-label={tool.downloadHref ? `${tool.name} 소개 (새 탭)` : `${tool.name} 실행 (새 탭)`}>{tool.downloadHref ? "소개 보기" : "실행하기"}<ArrowUpRight aria-hidden="true" /></a>
                  {tool.overviewHref && <a href={tool.overviewHref} target="_blank" rel="noopener noreferrer" className={styles.toolDownload} aria-label={`${tool.name} 소개 (새 탭)`}>소개 보기<ArrowUpRight aria-hidden="true" /></a>}
                  {tool.downloadHref && <a href={tool.downloadHref} target="_blank" rel="noopener noreferrer" className={styles.toolDownload} aria-label={`${tool.name} 다운로드 (새 탭)`}>다운로드<ArrowUpRight aria-hidden="true" /></a>}
                </div>
                </div>
                </div>
              </li>)}
            </ul>
          </section>
          <section id="external-audio-tools" aria-labelledby="external-audio-tools-title" className={styles.section}>
            <header className={styles.sectionHeading}>
              <h2 id="external-audio-tools-title">외부 도구 <small>{externalAudioTools.length}</small></h2>
            </header>
            <ul className={styles.siteList}>
              {externalAudioTools.map(tool => (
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
          </section>
          <a href="#resources-top" className={styles.backToTop}>맨 위로 <ArrowUpRight aria-hidden="true" /></a>
        </div>
    </main></PublicDataLanguage>
  );
}

function ResourceSites() {
  return (
    <>
      <ResourceCategoryNav />
      <main className={`${styles.directory} ${styles.sitesDirectory}`} id="resources-top">
        <header className={styles.heading}>
          <h1>추천 사이트</h1>
          <p className={styles.intro}>공연 일정, 악기 렌탈, 합주실, 음악 칼럼 등 공연 준비에 필요한 사이트를 모았습니다.</p>
          <div className={styles.summary}>
            <strong>{`${resourceCategories.length}개 분류 · ${resourceSiteCount}개 사이트`}</strong>
            <span>외부 링크는 새 탭에서 열립니다 <ArrowUpRight aria-hidden="true" /></span>
            <CollectionViewToggle />
          </div>
        </header>
        <div className={styles.siteSections}>
          {resourceCategories.map((category) => (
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

export function ResourcePreview() {
  return (
    <>
    <section className={styles.preview} aria-labelledby="toolkit-preview-title">
      <div className={styles.previewHeading}>
        <div><p className={styles.eyebrow}>MATRIX AUDIO TOOLKIT</p><h2 id="toolkit-preview-title">Audio Toolkit</h2><p>라이더 작성부터 측정·공연 운영까지, MATRIX 제작 도구와 외부 도구를 모았습니다.</p></div>
        <Link href="/toolkit" className={styles.previewAll}>Audio Toolkit 보기 <ArrowRight aria-hidden="true" /></Link>
      </div>
      <Link href="/toolkit" className={styles.toolkitPreview}><AudioLines aria-hidden="true" /><div><strong>MATRIX Audio Toolkit</strong><p>라이더 작성부터 측정·공연 운영까지, MATRIX 제작 도구와 외부 도구를 모았습니다.</p></div><span className={styles.toolkitStatus}>{`${audioToolCount}개 도구`}</span><ArrowRight aria-hidden="true" /></Link>
    </section>
    <section className={styles.preview} aria-labelledby="resource-preview-title">
      <div className={styles.previewHeading}>
        <div><p className={styles.eyebrow}>MATRIX RESOURCES</p><h2 id="resource-preview-title">추천 사이트</h2><p>공연 일정과 악기 렌탈부터 음악 칼럼까지, 필요한 사이트 {resourceSiteCount}곳을 모았습니다.</p></div>
        <Link href="/resources" className={styles.previewAll}>추천 사이트 보기 <ArrowRight aria-hidden="true" /></Link>
      </div>
      <div className={styles.previewCategories}>
        {resourceCategories.map((category, index) => <Link key={category.id} href={`/resources#${category.id}`}><span>{String(index + 1).padStart(2, "0")}</span><strong>{category.title}</strong><small>{category.sites.length}개 사이트 <ArrowUpRight aria-hidden="true" /></small></Link>)}
      </div>
    </section>
    </>
  );
}
