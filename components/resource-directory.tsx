import Link from "next/link";
import { ArrowRight, ArrowUpRight, AudioLines } from "lucide-react";
import { resourceCategories, resourceSiteCount } from "@/lib/resource-sites";
import { audioTools, getAudioToolkit } from "@/lib/audio-toolkit";
import { PublicImage } from "@/components/public-image";
import styles from "./resource-directory.module.css";

export async function ResourceDirectory({ kind = "sites" }: { kind?: "sites" | "toolkit" }) {
  const isToolkit = kind === "toolkit";
  const tools = isToolkit ? await getAudioToolkit() : [];
  return (
    <>
      {!isToolkit && <section className="market-filter-bar" aria-label="추천 사이트 분류">
        <nav className="market-filter-scroll" aria-label="추천 사이트 분류">
          <div className={styles.categories}>
            {resourceCategories.map(category => <a href={`#${category.id}`} key={category.id} className="market-filter-more"><span>{category.title}</span><small>{category.sites.length}</small></a>)}
          </div>
        </nav>
      </section>}
      <main className={styles.directory} id="resources-top">
      <header className={styles.heading}>
        <h1>{isToolkit ? "Audio Toolkit" : "추천 사이트"}</h1>
        <p className={styles.intro}>{isToolkit ? "측정, 시스템 설계, 현장 계산에 쓰는 음향 도구입니다." : "구인구직, 중고 장비, 음향 교육에 참고할 사이트를 모았습니다."}</p>
        <div className={styles.summary}><strong>{isToolkit ? `${tools.length}개 도구` : `${resourceCategories.length}개 분류 · ${resourceSiteCount}개 사이트`}</strong><span>외부 링크는 새 탭에서 열립니다 <ArrowUpRight aria-hidden="true" /></span></div>
      </header>
        <div className={styles.sections}>
          {isToolkit && <section id="audio-toolkit" aria-labelledby="audio-toolkit-title" className={styles.toolkit}>
            <h2 id="audio-toolkit-title" className="sr-only">MATRIX Audio Toolkit</h2>
            <ul className={styles.toolList}>
              {tools.map(tool => <li key={tool.id} className={`${styles.toolCard} market-venue-card`}>
                <div className={`market-card-photo ${styles.toolPhoto}`}><a href={tool.href} target="_blank" rel="noopener noreferrer" aria-label={tool.downloadHref ? `${tool.name} 소개 (새 탭)` : `${tool.name} 실행 (새 탭)`}><PublicImage src={tool.thumbnail} alt="" width={1280} height={720} sizes="(max-width: 600px) 100vw, (max-width: 1179px) 50vw, 400px" /></a></div>
                <div className={`${styles.toolCopy} market-card-copy`}>
                <h3>{tool.name}</h3>
                {tool.subtitle && <small className={styles.toolSubtitle}>{tool.subtitle}</small>}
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
          </section>}
          {!isToolkit && resourceCategories.map((category) => (
            <section key={category.id} id={category.id} aria-labelledby={`${category.id}-title`} className={styles.section}>
              <header className={styles.sectionHeading}>
                <div><h2 id={`${category.id}-title`}>{category.title} <small>{category.sites.length}</small></h2><p>{category.description}</p></div>
              </header>
              <ul className={styles.siteList}>
                {category.sites.map((site) => (
                  <li key={site.href} className={styles.site}>
                    <div className={styles.siteInfo}>
                      <h3>{site.name}</h3>
                      <p>{site.destination}</p>
                      <span className={styles.domain}>{new URL(site.href).hostname.replace(/^www\./, "")}</span>
                      {site.note && <small className={styles.note}>{site.note}</small>}
                      {site.extraLink && <a className={styles.extraLink} href={site.extraLink.href} target="_blank" rel="noopener noreferrer" aria-label={`${site.extraLink.label} (새 탭)`}>{site.extraLink.label} <ArrowUpRight aria-hidden="true" /></a>}
                    </div>
                    <a href={site.href} target="_blank" rel="noopener noreferrer" className={styles.visit} aria-label={`${site.name} — ${site.destination} (새 탭)`}>바로가기 <ArrowUpRight aria-hidden="true" /></a>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <a href="#resources-top" className={styles.backToTop}>맨 위로 <ArrowUpRight aria-hidden="true" /></a>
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
        <div><p className={styles.eyebrow}>MATRIX AUDIO TOOLKIT</p><h2 id="toolkit-preview-title">Audio Toolkit</h2><p>공연을 준비하는 엔지니어를 위해 MATRIX가 만든 도구들.</p></div>
        <Link href="/toolkit" className={styles.previewAll}>Audio Toolkit 보기 <ArrowRight aria-hidden="true" /></Link>
      </div>
      <Link href="/toolkit" className={styles.toolkitPreview}><AudioLines aria-hidden="true" /><div><strong>MATRIX Audio Toolkit</strong><p>공연을 준비하는 엔지니어를 위해 MATRIX가 만든 도구들.</p></div><span className={styles.toolkitStatus}>{`${audioTools.length}개 도구`}</span><ArrowRight aria-hidden="true" /></Link>
    </section>
    <section className={styles.preview} aria-labelledby="resource-preview-title">
      <div className={styles.previewHeading}>
        <div><p className={styles.eyebrow}>MATRIX RESOURCES</p><h2 id="resource-preview-title">추천 사이트</h2><p>구인구직부터 청음 연습까지, 필요한 사이트 {resourceSiteCount}곳을 모았습니다.</p></div>
        <Link href="/resources" className={styles.previewAll}>추천 사이트 보기 <ArrowRight aria-hidden="true" /></Link>
      </div>
      <div className={styles.previewCategories}>
        {resourceCategories.map((category, index) => <Link key={category.id} href={`/resources#${category.id}`}><span>{String(index + 1).padStart(2, "0")}</span><strong>{category.title}</strong><small>{category.sites.length}개 사이트 <ArrowUpRight aria-hidden="true" /></small></Link>)}
      </div>
    </section>
    </>
  );
}
