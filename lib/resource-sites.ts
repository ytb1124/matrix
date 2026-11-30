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
  sites: readonly ResourceSite[];
};

// 목적에 맞는 검색 결과·게시판·훈련 화면을 우선합니다.
export const resourceCategories: readonly ResourceCategory[] = [
  {
    id: "indie-shows",
    title: "인디 공연 일정",
    sites: [
      {
        name: "인디스트릿",
        href: "https://indistreet.com/weekly",
        destination: "이번 주 인디 공연 · 날짜별 공연장과 출연진",
        extraLink: { label: "전체 공연 검색", href: "https://indistreet.com/gigs" },
      },
      {
        name: "인디고 Indiego",
        href: "https://www.indiego.co.kr/schedule",
        destination: "인디 공연 달력 · 공연 시간·장소·예매 및 현장 가격",
        extraLink: { label: "홍대 공연 모아보기", href: "https://www.indiego.co.kr/concerts/hongdae" },
      },
      {
        name: "페스티벌라이프 GIGS",
        href: "https://festivallife.kr/gigs",
        destination: "국내 인디 공연 소식 · 단독공연·클럽 공연과 티켓 안내",
      },
      {
        name: "Live Gig Korea",
        href: "https://gigkorea.emoisforlovers.com/ko",
        destination: "지역·장르별 라이브 공연 검색 · 목록·포스터·달력 보기",
      },
    ],
  },
  {
    id: "band-rental",
    title: "밴드 악기 렌탈",
    sites: [
      { name: "조은악기", href: "https://kt0053.wixsite.com/lightsound/inst", destination: "기타 앰프 5만 원부터 · 드럼 10만 원부터" },
      { name: "팜컴시스템즈", href: "https://www.palmcom.co.kr/42", destination: "기타 앰프 7만 원 · 드럼·건반 각 12만 원" },
      { name: "유어메이트", href: "https://yourmate.io/rental22", destination: "마샬 MG101FX 6만 원 · 야마하 드럼 10만 원" },
      { name: "에이원음향렌탈", href: "https://a1rental.co.kr/sub03/sub03.php", destination: "서울 강서 · 드럼 15만 원부터 · 기타·베이스 앰프 각 5만 원부터 · VAT 별도" },
      { name: "유어앰프", href: "https://youramp.kr/", destination: "서울 마포 · 당일 반납 기준 버스킹 드럼 8만 원 · 버스킹 앰프 2만 원부터" },
      { name: "카우컴퍼니", href: "https://www.cow-company.com/blank-56", destination: "경기 남양주 · 드럼·기타/베이스 앰프·건반 세트 60만 원 · 설치·철수 및 VAT 별도" },
      { name: "으막 렌탈", href: "https://litt.ly/eumac", destination: "드럼·밴드 장비·오케스트라 타악기 렌탈 · 운송·설치 견적" },
    ],
  },
  {
    id: "rehearsal",
    title: "공연 리허설·대형 합주실",
    sites: [
      { name: "듈 리허설 스튜디오", href: "https://www.spacecloud.kr/space/72143", destination: "홍대 · 최대 50명 · 시간당 11만 원 (최소 3시간)" },
      { name: "아프로뮤직 합주실", href: "https://linktr.ee/afromusicstudio", destination: "공연 리허설·밴드 합주 공간 안내" },
      { name: "하이톤 합주실", href: "https://studio.symmetricbyte.com/product/book_studio/", destination: "포천 · 60평, 최대 80명 · 4시간 단위 예약" },
      { name: "서울생활문화센터 서교", href: "https://seogyocenter.or.kr/space3rent", destination: "서교동 · 연습실 3은 85.8㎡ 밴드 합주실 · 드럼·앰프 구비" },
      { name: "엘피사운드스튜디오", href: "https://www.lpsoundstudio.co.kr/aboutus", destination: "양재동 · 30평 A룸 · 공연 리허설용 음향 시스템" },
      { name: "온맘씨어터", href: "https://onmamtheater.kr/rental", destination: "홍대 · 104석 공연장 리허설 대관 · 기본 3시간 60만 원 (VAT 별도)" },
    ],
  },
  {
    id: "music-columns",
    title: "음악·음향 칼럼",
    sites: [
      { name: "제너레이트 ZENERATE", href: "https://www.realzenerate.com/", destination: "김도헌·장준환의 신보 리뷰와 뮤지션 인터뷰" },
      { name: "PICK SERVICE", href: "https://page.stibee.com/archives/398398", destination: "김윤하의 한국 대중음악 뉴스레터" },
      { name: "이즘 IZM", href: "https://www.izm.co.kr/", destination: "싱글·앨범 리뷰, 인터뷰와 특집 칼럼" },
      { name: "인디스트릿 공연 소식", href: "https://cafe.daangn.com/indistreet", destination: "홍대 인디 공연과 커뮤니티 새 글" },
      { name: "이수용 교수 블로그", href: "https://blog.naver.com/fuzionlabs", destination: "듣는 즐거움 · 네이버 블로그" },
      { name: "문현민 실장 블로그", href: "https://blog.naver.com/mhyunmini", destination: "문현민의 네이버 블로그" },
      { name: "Dave Rat", href: "https://www.youtube.com/playlist?list=PL3415A75C7AAF2CC9", destination: "Dave Rat Sound Videos 재생목록" },
    ],
  },
  {
    id: "used-gear",
    title: "중고 악기·음향장비",
    sites: [
      { name: "뮬 악기장터", href: "https://www.mule.co.kr/bbs/market", destination: "중고악기 매물 목록" },
      { name: "큐오넷", href: "https://www.cuonet.com/bbs/board.php?bo_table=club_market", destination: "큐오 중고장터" },
      { name: "소리전자", href: "https://www.soriaudio.com/index.php?mid=sell_market_new", destination: "오디오·장비 판매장터" },
      { name: "중고나라", href: "https://web.joongna.com/search/%EC%9D%8C%ED%96%A5", destination: "‘음향’ 검색 결과" },
      { name: "번개장터", href: "https://m.bunjang.co.kr/keywords/%EC%9D%8C%ED%96%A5", destination: "‘음향’ 검색 결과" },
    ],
  },
  {
    id: "jobs",
    title: "채용·구인구직",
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
    id: "information",
    title: "음향 기술 자료",
    sites: [
      { name: "avMIX", href: "https://www.avmix.co.kr/115", destination: "테크 기사 목록" },
      { name: "무대음향협회 SSM", href: "https://www.stagesoundkorea.com/category/stagesoundmagazine/", destination: "협회지 SSM 모음" },
      { name: "FOH Online", href: "https://fohonline.com/category/blogs/new-gear/", destination: "음향장비 소식 목록" },
      { name: "Mix Online", href: "https://www.mixonline.com/live-sound", destination: "Live Sound 기사 목록", note: "접속 환경에 따라 보안 확인이 표시될 수 있어요." },
      { name: "Sound On Sound", href: "https://www.soundonsound.com/techniques", destination: "녹음·믹싱 기술 자료" },
      { name: "Tape Op", href: "https://tapeop.com/interviews", destination: "엔지니어·프로듀서 인터뷰" },
      { name: "Sound Design Live", href: "https://www.sounddesignlive.com/category/pro-audio-podcast/", destination: "라이브 음향 엔지니어 인터뷰·팟캐스트" },
      { name: "Audio University", href: "https://audiouniversityonline.com/blog/", destination: "음향 교육 기사 목록" },
      { name: "Sengpiel Audio", href: "https://sengpielaudio.com/Calculations03.htm", destination: "음향 계산기·공식 모음" },
    ],
  },
  {
    id: "ear-training",
    title: "음향 교육·청음 훈련",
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
