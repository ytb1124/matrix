export type ResourceSite = {
  name: string;
  href: string;
  destination: string;
  note?: string;
  extraLink?: { label: string; href: string };
};

export type ResourceCategory = {
  id: string;
  title: string;
  description: string;
  sites: readonly ResourceSite[];
};

// 목적에 맞는 검색 결과·게시판·훈련 화면을 우선합니다.
export const resourceCategories: readonly ResourceCategory[] = [
  {
    id: "jobs",
    title: "채용·구인구직",
    description: "음향 채용부터 공연 스태프 모집, 프리랜서 의뢰까지.",
    sites: [
      { name: "아트모아", href: "https://www.artmore.kr/sub/recruit/search_list.do?keyword=%EC%9D%8C%ED%96%A5", destination: "‘음향’ 채용 검색 결과" },
      { name: "무대음향협회", href: "https://www.stagesoundkorea.com/구인구직/", destination: "구인구직 게시판" },
      { name: "뮬 구인구직", href: "https://www.mule.co.kr/bbs/info/recruit?page=1&map=list&mode=list&region=&start_price=&end_price=&qf=title_legacy&qs=%EC%9D%8C%ED%96%A5&category=&ct1=&ct2=&ct3=&store=&options=&soldout=&sell_status=&sido=&gugun=&dong=&period=6&of=wdate&od=desc&andor=and&v=l", destination: "제목에 ‘음향’이 포함된 구인구직 글" },
      { name: "미디어잡", href: "https://www.mediajob.co.kr/search/search.htm?search=%EC%9D%8C%ED%96%A5", destination: "‘음향’ 검색 결과" },
      { name: "필름메이커스", href: "https://www.filmmakers.co.kr/crewRecruitingPro/category/26079845", destination: "스탭 모집 PRO · 사운드" },
      { name: "SoundBetter", href: "https://soundbetter.com/s/mixing-engineers", destination: "의뢰 가능한 믹싱 엔지니어 목록" },
    ],
  },
  {
    id: "used-gear",
    title: "중고 악기·음향장비",
    description: "악기와 녹음 장비, 라이브 음향장비를 찾는 장터.",
    sites: [
      { name: "뮬 악기장터", href: "https://www.mule.co.kr/bbs/market", destination: "중고악기 매물 목록" },
      { name: "큐오넷", href: "https://www.cuonet.com/bbs/board.php?bo_table=club_market", destination: "큐오 중고장터" },
      { name: "소리전자", href: "https://www.soriaudio.com/index.php?mid=sell_market_new", destination: "오디오·장비 판매장터" },
      { name: "중고나라", href: "https://web.joongna.com/search/%EC%9D%8C%ED%96%A5", destination: "‘음향’ 검색 결과" },
      { name: "번개장터", href: "https://m.bunjang.co.kr/keywords/%EC%9D%8C%ED%96%A5", destination: "‘음향’ 검색 결과" },
    ],
  },
  {
    id: "information",
    title: "음향 정보·전문가 콘텐츠",
    description: "음향 기술 자료, 장비 소식과 현장 엔지니어의 이야기.",
    sites: [
      { name: "Sengpiel Audio", href: "https://sengpielaudio.com/Calculations03.htm", destination: "음향 계산기·공식 모음" },
      { name: "FOH Online", href: "https://fohonline.com/category/blogs/new-gear/", destination: "음향장비 소식 목록" },
      { name: "avMIX", href: "https://www.avmix.co.kr/115", destination: "테크 기사 목록" },
      { name: "무대음향협회 SSM", href: "https://www.stagesoundkorea.com/category/stagesoundmagazine/", destination: "협회지 SSM 모음" },
      { name: "Mix Online", href: "https://www.mixonline.com/live-sound", destination: "Live Sound 기사 목록", note: "접속 환경에 따라 보안 확인이 표시될 수 있어요." },
      { name: "Sound On Sound", href: "https://www.soundonsound.com/techniques", destination: "녹음·믹싱 기술 자료" },
      { name: "Tape Op", href: "https://tapeop.com/interviews", destination: "엔지니어·프로듀서 인터뷰" },
      { name: "Sound Design Live", href: "https://www.sounddesignlive.com/category/pro-audio-podcast/", destination: "라이브 음향 엔지니어 인터뷰·팟캐스트" },
      { name: "Dave Rat", href: "https://www.youtube.com/playlist?list=PL3415A75C7AAF2CC9", destination: "Dave Rat Sound Videos 재생목록" },
      { name: "Audio University", href: "https://audiouniversityonline.com/blog/", destination: "음향 교육 기사 목록" },
    ],
  },
  {
    id: "ear-training",
    title: "음향 교육·청음 훈련",
    description: "직접 듣고 조작하며 배우는 청음·EQ·음악 기초.",
    sites: [
      { name: "Critical Listening Lab", href: "https://www.criticallisteninglab.com/ko", destination: "GRAMMY AWARD 한주수 감독님의 인터랙티브 청음 훈련 플랫폼" },
      { name: "SoundLab", href: "https://soundlab.jjuapp.com/tools/eq-ear/", destination: "EQ 주파수 청음 연습" },
      { name: "WebTET", href: "https://www.webtet.net/apcl/#/parametric", destination: "파라메트릭 EQ 청음 훈련" },
      { name: "Ableton Learning Synths", href: "https://learningsynths.ableton.com/", destination: "소리를 조작하며 배우는 신시사이저 수업" },
      { name: "Ableton Learning Music", href: "https://learningmusic.ableton.com/", destination: "브라우저에서 시작하는 음악 기초 수업" },
      { name: "SoundGym", href: "https://www.soundgym.co/playground/test?t=eq&lp=eq", destination: "EQ 소리 맞추기 체험 시작 화면" },
      { name: "ToneGym", href: "https://www.tonegym.co/exercise/intervals", destination: "음정 듣기·비교 연습" },
    ],
  },
  {
    id: "indie-artists",
    title: "인디 아티스트 소개",
    description: "새로운 아티스트를 만나는 소개, 인터뷰와 라이브 영상.",
    sites: [
      { name: "EBS 스페이스 공감 · 헬로루키", href: "https://www.ebs.co.kr/space/broadcast/search", destination: "공감 방송·아티스트 목록", extraLink: { label: "헬로루키 2022 소개", href: "https://www.ebs.co.kr/space/rookie/2022" } },
      { name: "경기인디스땅스", href: "https://www.gcon.or.kr/gcon/search/search/boardList.do?menuNo=200157&q=%EC%9D%B8%EB%94%94%EC%8A%A4%EB%95%85%EC%8A%A4", destination: "경기콘텐츠진흥원 ‘인디스땅스’ 검색 결과" },
      { name: "CJ 튠업", href: "https://www.cjazit.org/support/tune-up/selection", destination: "역대 선정 뮤지션 목록" },
      { name: "Korean Indie", href: "https://www.koreanindie.com/category/interviews/", destination: "뮤지션 인터뷰 목록" },
      { name: "인디스트릿", href: "https://indistreet.com/artists", destination: "등록 아티스트 목록" },
      { name: "Indiego", href: "https://www.indiego.co.kr/artists", destination: "아티스트 소개 목록" },
      { name: "온스테이지", href: "https://www.youtube.com/@official.onstage/videos", destination: "기존 공연 영상 아카이브" },
    ],
  },
];

export const resourceSiteCount = resourceCategories.reduce((count, category) => count + category.sites.length, 0);
