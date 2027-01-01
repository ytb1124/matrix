export type Ternary = true | false | null;
export type RegistrationStatus = "registered" | "not_registered" | "unknown" | "verification_pending";
export const VENUE_CATEGORIES = ["라이브 클럽 및 카페", "대중음악 공연장"] as const;
export type VenueCategory = (typeof VENUE_CATEGORIES)[number];

/** 화면에서 사용하는 두 단계 분류. 원본 venue_type 값은 DB에 그대로 보존한다. */
export function normalizeVenueCategory(value: unknown, name?: unknown): VenueCategory {
  const raw = String(value ?? "").trim().toLowerCase();
  const venueName = String(name ?? "").trim().toLowerCase();
  if (raw === VENUE_CATEGORIES[0]) return VENUE_CATEGORIES[0];
  if (/대중음악|전문 공연장/.test(raw)) return VENUE_CATEGORIES[1];
  if (/kt&g|상상마당|yes24|감마홀/.test(venueName)) return "대중음악 공연장";
  return VENUE_CATEGORIES[0];
}
export type SourceType = "official" | "mule" | "phone" | "social" | "on_site" | "other";
export type SourceVerificationStatus = "official" | "online_post" | "direct" | "unknown";

export type VenueSource = {
  type: SourceType;
  url: string | null;
  title: string | null;
  postedAt: string | null;
  checkedAt: string | null;
  verificationStatus: SourceVerificationStatus;
};

export type VenueEquipmentAttachment = {
  id: string;
  fileUrl: string;
  fileName: string;
  fileType: "pdf" | "image";
  mimeType: string | null;
  sortOrder: number;
};

export type Engineer = {
  id: string;
  ownerManaged?: boolean;
  slug: string;
  homepageSlug?: string;
  displayName: string;
  profileImageUrl: string | null;
  roles: string[];
  activityAreas: string[];
  specialties: string[];
  bio: string | null;
  contactUrl: string | null;
  snsUrl: string | null;
  portfolioUrl: string | null;
  isPublic: boolean;
  headline?: string | null;
  region?: string | null;
  careerStartYear?: number | null;
  genres?: string[];
  skills?: string[];
  equipment?: Array<{ category: string; name: string }>;
  credits?: import("./engineer-profile").EngineerCredit[];
  services?: import("./engineer-services").EngineerService[];
  careerHistory?: import("./engineer-services").CareerEntry[];
  certifications?: import("./engineer-profile").EngineerCertification[];
  venueExperiences?: Array<{ venueId: string | null; venueName: string; role: string; period: string; projectName: string }>;
  links?: Array<{ kind: string; label: string; url: string }>;
  updatedAt?: string | null;
  venues: Array<{ slug: string; name: string; experienceNote: string | null }>;
};

export type Venue = {
  id?: string;
  slug: string;
  name: string;
  type: string;
  district: string;
  neighborhood?: string | null;
  area: string;
  address: string;
  nearestStation: string;
  contact: string;
  officialUrl: string;
  sourceUrl: string;
  status: string;
  capacity: number | null;
  seatedCapacity?: number | null;
  standingCapacity?: number | null;
  images?: string[];
  equipmentAttachments?: VenueEquipmentAttachment[];
  stageSize?: string | null;
  editorComment?: {
    performance: string | null;
    stageAndFlow: string | null;
    operations: string | null;
    externalEngineer: string | null;
    suitableFor: string | null;
  };
  stageWidthM?: number | null;
  stageDepthM?: number | null;
  stageHeightM?: number | null;
  ceilingHeightM?: number | null;
  fohPosition?: string | null;
  videoEquipment?: string | null;
  projectionScreen?: string | null;
  prices: {
    weekday: string | null;
    weekend: string | null;
    weekdayMin: number | null;
    weekendMin: number | null;
    fridayMin?: number | null;
    saturdayMin?: number | null;
    sundayMin?: number | null;
    rentalHours: string | null;
    taxIncluded: Ternary;
    notes: string | null;
  };
  staff: {
    soundEngineer: Ternary;
    houseEngineerAvailable?: Ternary;
    externalEngineerAllowed?: Ternary;
    monitorEngineer?: Ternary;
    lightingOperator: Ternary;
    stageStaff: Ternary;
    includedNotes: string | null;
    extraFee: string | null;
    notes: string | null;
  };
  audio: {
    console: string | null;
    mainPa: string | null;
    monitor: string | null;
    wiredMic: string | null;
    wirelessMic: string | null;
    diBox: string | null;
  };
  backline: {
    drums: string | null;
    drumsIncluded?: Ternary;
    guitarAmp: string | null;
    guitarAmpIncluded?: Ternary;
    bassAmp: string | null;
    bassAmpIncluded?: Ternary;
    keyboard: string | null;
    keyboardIncluded?: Ternary;
    notes: string | null;
  };
  facilities: {
    parking: Ternary;
    waitingRoom: Ternary;
    accessibility: Ternary;
    elevator?: Ternary;
    easyLoadIn?: Ternary;
  };
  lighting?: {
    fixtures: string | null;
    movingLights: string | null;
    followSpot: string | null;
    console: string | null;
    notes: string | null;
  };
  latitude: number | null;
  longitude: number | null;
  locationVerified?: boolean;
  geocodedAt?: string | null;
  lastCheckedAt: string | null;
  verificationStatus: "verified" | "needs_review" | "unverified";
  registrationStatus?: RegistrationStatus;
  registrationSource?: string | null;
  registrationCheckedAt?: string | null;
  registrationNote?: string | null;
  updatedAt?: string | null;
  sources?: VenueSource[];
  engineers?: Engineer[];
  accent: string;
};

export const venues: Venue[] = [
  {
    slug: "hongdae-flex-lounge",
    name: "홍대 플렉스라운지",
    type: "라이브 클럽 및 카페",
    district: "마포구",
    neighborhood: "서교동",
    area: "합정",
    address: "서울특별시 마포구 양화로 100-10 다내리빌딩 지하 1층",
    nearestStation: "홍대입구역",
    contact: "010-3180-4620 / 010-2207-0100",
    officialUrl: "https://flexlounge.susanghanst.com/",
    sourceUrl: "https://flexlounge.susanghanst.com/rental",
    status: "운영 중",
    capacity: 250,
    seatedCapacity: 150,
    standingCapacity: 250,
    stageSize: "무대 7 × 4.5m, 높이 0.6m. 관객석 1층 120석·2층 30석.",
    stageWidthM: 7,
    stageDepthM: 4.5,
    stageHeightM: 0.6,
    prices: {
      weekday: "월–목 60만~80만 원, 금 90만~110만 원 (월별 상이)",
      weekend: "토 130만~150만 원, 일 100만~120만 원 (월별 상이)",
      weekdayMin: 600000,
      weekendMin: 1000000,
      fridayMin: 900000,
      saturdayMin: 1300000,
      sundayMin: 1000000,
      rentalHours: "기본 8시간",
      taxIncluded: false,
      notes: "공연 3시간 포함 기본 8시간, 오퍼레이팅·악기 포함, VAT 별도. 11~12월 월~목 80만·금 110만·토 150만·일 120만원. 8·9월은 공식 표의 시즌 범위가 겹쳐 견적 확인. 공연 3시간 초과 시간당 15만, 대관 8시간 초과 시간당 10만, 두 조건 동시 초과 시간당 20만원. 23시 이후·10시 이전 시간당 15만원 추가. 공휴일·극성수기 문의.",
    },
    staff: { soundEngineer: true, lightingOperator: null, stageStaff: null, includedNotes: "음향 엔지니어", extraFee: "중계팀·카메라 구성에 따라 55만~90만 원", notes: null },
    audio: {
      console: "Behringer X32",
      mainPa: "dB Technologies DVA K5 ×12, DVA KS20 ×2",
      monitor: "Yamaha DHR12M ×4, Turbosound TFX122M-AN ×2, P16-M ×6",
      wiredMic: "유선 마이크 ×2",
      wirelessMic: "무선 마이크 6대",
      diBox: "2채널 DI 4개 / 모노 DI 1개",
    },
    backline: {
      drums: "Pearl Decade Maple 5-piece, Zildjian A Custom / DC Cymbals",
      guitarAmp: "Marshall JVM 410H + 1960A, Fender Hot Rod Deluxe IV",
      bassAmp: "Ampeg SVT7 Pro + SVT-410HLF",
      keyboard: "Yamaha S90 ES, Motif ES7, MODX 7+",
      notes: "건반 사용 대수에 따라 선택 모델 및 추가 요금 조건이 있음.",
    },
    facilities: { parking: true, waitingRoom: true, accessibility: null },
    locationVerified: true,
    latitude: 37.5525232,
    longitude: 126.9189801,
    lastCheckedAt: "2026-11-21",
    verificationStatus: "unverified",
    accent: "violet",
  },
  {
    slug: "susanghan-street-2",
    name: "수상한 거리 2호점",
    type: "라이브 클럽 및 카페",
    district: "마포구",
    neighborhood: "서교동",
    area: "합정",
    address: "서울특별시 마포구 양화로16길 26 성화빌딩 지하 1층",
    nearestStation: "홍대입구역 9번 출구",
    contact: "010-3180-4620 / 010-2207-0100",
    officialUrl: "https://no2.susanghanst.com/",
    sourceUrl: "https://no2.susanghanst.com/rental",
    status: "운영 중",
    capacity: null,
    seatedCapacity: 70,
    projectionScreen: "프로젝터 사용 가능, 노트북 지참",
    videoEquipment: "유튜브 송출 가능",
    prices: { weekday: "월–목 25만~30만 원, 금 40만~50만 원 (월별 상이)", weekend: "토 50만~60만 원 (월별 상이)", weekdayMin: 250000, weekendMin: 500000, fridayMin: 400000, saturdayMin: 500000, sundayMin: null, rentalHours: "5시간(본공연 약 2시간)", taxIncluded: false, notes: "1·3~10월 월~목25/금40/토50만원, 2월 월~목25/금50/토60만원, 11~12월 월~목30/금50/토60만원. VAT 별도, 음향 운영·악기 포함. 연장10만원/시간, 24시 이후15만원/시간. 영상5만원, 세컨건반5만원, 아스테라 조명 15만원(사전 신청), 조명감독 인건비 별도 확인, 사진15만원. 계약금60%, 계약 후2주 안에 잔금, 큐시트1주 전." },
    staff: { soundEngineer: true, lightingOperator: null, stageStaff: null, includedNotes: "음향 엔지니어", extraFee: "아스테라 조명 사용 15만원(사전 신청). 조명감독 인건비는 별도 확인.", notes: null },
    audio: { console: "Behringer X32 COMPACT", mainPa: "LD Systems MAUI11G2", monitor: null, wiredMic: "유선 마이크 4대", wirelessMic: "없음", diBox: "없음" },
    backline: { drums: "SONOR 어쿠스틱 드럼 5기통", guitarAmp: "Vox Night Train NT-15H, Marshall JVM 410H", bassAmp: "Markbass Little Mark 250 Black Line", keyboard: "Kurzweil K2700", notes: "세컨드 건반 Motif ES6 추가 5만 원." },
    facilities: { parking: null, waitingRoom: null, accessibility: null },
    locationVerified: true,
    latitude: 37.5529882, longitude: 126.9209697, lastCheckedAt: "2026-11-21", verificationStatus: "unverified", accent: "blue",
  },
  {
    slug: "club-steelface",
    name: "클럽 스틸페이스",
    type: "라이브 클럽 및 카페",
    district: "마포구",
    area: "홍대",
    neighborhood: "서교동",
    address: "서울 마포구 어울마당로 136-3 3층/옥상",
    nearestStation: "홍대입구역 (2·경의중앙·공항철도)",
    contact: "010-4448-9505",
    officialUrl: "https://www.instagram.com/clubsteelface",
    sourceUrl: "https://www.mule.co.kr/bbs/info/club?idx=69174749",
    status: "운영 중",
    capacity: null,
    prices: { weekday: "월–목 55만 원, 금 65만 원", weekend: "토 70만 원, 일 65만 원", weekdayMin: 550000, weekendMin: 650000, fridayMin: 650000, saturdayMin: 700000, sundayMin: 650000, rentalHours: "기본 4시간", taxIncluded: null, notes: "기본시간 이후 10만 원/시간. 단축 대관 가능." },
    staff: { soundEngineer: true, lightingOperator: null, stageStaff: null, includedNotes: "음향 엔지니어", extraFee: null, notes: null },
    audio: { console: "Behringer WING Compact", mainPa: "Turbosound TXD151, FBT X-Sub18", monitor: "HK Pro12MA ×3, JBL ×1", wiredMic: "Shure SM58 ×4, SM57 ×1", wirelessMic: "없음", diBox: "EWI Stereo DI ×2, Mono DI ×2" },
    backline: { drums: null, guitarAmp: null, bassAmp: null, keyboard: null, notes: "마이크 스탠드 보유" },
    facilities: { parking: null, waitingRoom: null, accessibility: null },
    latitude: null, longitude: null, lastCheckedAt: null, verificationStatus: "unverified", accent: "red",
  },
  {
    slug: "flex-no-3",
    name: "플렉스 3호점",
    type: "라이브 클럽 및 카페",
    district: "마포구",
    area: "상수",
    neighborhood: "상수동",
    address: "서울 마포구 독막로 68 (상수동 321-1) 지하1층",
    nearestStation: "상수역 (6호선 1번 출구 도보 약 2분) / 합정역 (2·6호선)",
    contact: "010-3180-4620 / 010-2207-0100",
    officialUrl: "https://flexno3.susanghanst.com/",
    sourceUrl: "https://flexno3.susanghanst.com/rental",
    status: "운영 중",
    capacity: null,
    seatedCapacity: 130,
    stageSize: "무대 8 × 3.5m. 최대 좌석 130석(철제의자 110개), 스탠딩 170명 이상으로 안내. 행사별 정원 문의.",
    stageWidthM: 8,
    stageDepthM: 3.5,
    prices: { weekday: "월–목 60만 원, 금 70만 원", weekend: "토 120만~130만 원, 일 70만~80만 원 (월별 상이)", weekdayMin: 600000, weekendMin: 700000, fridayMin: 700000, saturdayMin: 1200000, sundayMin: 700000, rentalHours: "8시간(본공연 3시간 포함). 일요일 13:30 이후", taxIncluded: null, notes: "일반 월~목60/금·일70/토120만원. 2·8·11·12월 일80/토130만원. 공연3시간 초과15만원/시간, 대관8시간 초과10만원/시간, 23시 이후·10시 이전15만원/시간. 공연시간과 대관시간을 모두 초과하면 시간당 25만원. P16대당1만원, 건반3대5만원, 멀티녹음10만원, 와이드촬영5만원, 아스테라15만원. 계약금 안내는 금액표와 60% 규정이 달라 계약 시 확인." },
    staff: { soundEngineer: true, lightingOperator: null, stageStaff: null, includedNotes: null, extraFee: null, notes: null },
    audio: { console: "Wing", mainPa: "Electro-Voice ELX200 15P", monitor: "Turbosound TFX122M-AN 6대 / Behringer P16-M 7대(예비 1대 포함, 대당 1만원)", wiredMic: "Shure Beta 58 X1, SM 57 X3, SM 58 X1,  AKG Drum set Session 1set ​", wirelessMic: "Myfix Dynamic Wireless Microphone System, HW-920 X 6(925~932MHz)", diBox: "Radial ProD2 4개 / Klark Teknik DN100 2개" },
    backline: { drums: null, guitarAmp: null, bassAmp: null, keyboard: null, notes: null },
    facilities: { parking: true, waitingRoom: null, accessibility: null },
    latitude: null, longitude: null, lastCheckedAt: "2026-11-21", verificationStatus: "unverified", accent: "amber",
  },
  {
    slug: "space-hong",
    name: "SPACE HONG",
    type: "라이브 클럽 및 카페",
    district: "마포구",
    neighborhood: "서교동",
    area: "홍대",
    address: "서울특별시 마포구 동교로 144 지하 1층",
    nearestStation: "홍대입구역",
    contact: "010-3909-2443",
    officialUrl: "https://www.space-hong.com",
    sourceUrl: "https://www.space-hong.com/pricing",
    status: "운영 중",
    capacity: 150,
    seatedCapacity: 100,
    standingCapacity: 150,
    projectionScreen: "LED 스크린 4m × 2.5m 및 프로젝터",
    prices: { weekday: "월~목 65만~75만원, 금 75만~126만원", weekend: "토·일 일반기 5시간 90만원, 10~12월 7시간 154만원", weekdayMin: 650000, weekendMin: 900000, fridayMin: 750000, saturdayMin: 900000, sundayMin: 900000, rentalHours: "일반기 5시간부터 · 10~12월 월~목 5시간, 금~일 7시간부터", taxIncluded: null, notes: "공연 일반기 월~목 13만원/시간(5시간 65만원), 금 15만원/시간(75만원), 토·일 18만원/시간(90만원). 10~12월 월~목 15만원/시간(5시간 75만원), 금 18만원/시간(7시간 126만원), 토·일 22만원/시간(7시간 154만원). 월~목 8시간 공연 패키지 일반기 90만원, 10~12월 110만원. VAT·공휴일 요금 미기재. 기본 음향·조명 오퍼레이터 2명 포함. 인원 50명 이상, 퍼스널 모니터, 멀티트랙, 드럼 정리 각 10만원 추가. 추가 오퍼레이터 1명당 2만원/시간. 기본 건반 Yamaha MX88 1대, 추가 MODX6 대여·설치 5만원." },
    staff: { soundEngineer: true, lightingOperator: true, stageStaff: null, includedNotes: "음향 엔지니어, 조명감독", extraFee: null, notes: "외부 엔지니어 동반 불가" },
    audio: { console: "Midas M32R", mainPa: "HK Audio L5 112 XA 2대 / L SUB 1800 A 2대", monitor: "HK Audio PR:O 12 XD 5대, Behringer P16-HQ 5대 / P2 4대", wiredMic: "Shure SM58·SM57 합계 6대", wirelessMic: "Sennheiser EW-D 4대", diBox: "dbx dB12 3개, Radial J48 1개, J48 Stereo 1개, 기타 스테레오 DI 2개" },
    backline: { drums: null, guitarAmp: null, bassAmp: null, keyboard: null, notes: null },
    facilities: { parking: true, waitingRoom: true, accessibility: null },
    latitude: null, longitude: null, lastCheckedAt: "2027-01-01", verificationStatus: "unverified", accent: "emerald",
  },
  {
    slug: "roller-coaster",
    name: "Roller Coaster",
    type: "라이브 클럽 및 카페",
    district: "마포구",
    neighborhood: "서교동",
    area: "합정",
    address: "서울 마포구 서교동 446-60 청람빌딩 지하",
    nearestStation: "합정역 (2·6호선 3번 출구 도보 약 6분) / 홍대입구역 (2호선)",
    contact: "@club_rollercoaster / 010-7669-4612 / 070-8281-4612",
    officialUrl: "https://www.instagram.com/hallrollercoaster/",
    sourceUrl: "https://www.mule.co.kr/bbs/info/club?idx=3926878",
    status: "운영 중",
    capacity: null,
    prices: { weekday: "월–목 43만 원, 금 60만 원", weekend: "토 75만 원, 일 60만 원", weekdayMin: 430000, weekendMin: 600000, fridayMin: 600000, saturdayMin: 750000, sundayMin: 600000, rentalHours: "기본 6시간", taxIncluded: false, notes: null },
    staff: { soundEngineer: null, lightingOperator: null, stageStaff: null, includedNotes: null, extraFee: null, notes: null },
    audio: { console: null, mainPa: null, monitor: null, wiredMic: null, wirelessMic: null, diBox: null },
    backline: { drums: null, guitarAmp: null, bassAmp: null, keyboard: null, notes: null },
    facilities: { parking: null, waitingRoom: null, accessibility: null },
    latitude: null, longitude: null, lastCheckedAt: null, verificationStatus: "unverified", accent: "cyan",
  },
  {
    slug: "001-live-hall",
    name: "001라이브홀",
    type: "라이브 클럽 및 카페",
    district: "마포구",
    neighborhood: "성산동",
    area: "망원",
    address: "서울특별시 마포구 성산동 260-8 B1",
    nearestStation: "망원역",
    contact: "010-3293-2245",
    officialUrl: "https://cafe.naver.com/001livehall",
    sourceUrl: "https://www.mule.co.kr/bbs/info/club?idx=68352615",
    status: "운영 중",
    capacity: null,
    prices: { weekday: "월–목 80만 원(대학생) / 90만 원(일반), 금 100만 원(대학생) / 110만 원(일반)", weekend: "토 130만 원(대학생) / 140만 원(일반), 일 100만 원(대학생) / 110만 원(일반)", weekdayMin: 800000, weekendMin: 1000000, fridayMin: 1000000, saturdayMin: 1300000, sundayMin: 1000000, rentalHours: "기본 7시간", taxIncluded: false, notes: "8·11·12월 기본료 10만 원 추가(VAT 별도). 대관 7시간 또는 본공연 3시간 초과 시 30분당 10만 원 추가." },
    staff: { soundEngineer: true, lightingOperator: null, stageStaff: null, includedNotes: null, extraFee: null, notes: null },
    audio: { console: null, mainPa: null, monitor: null, wiredMic: null, wirelessMic: null, diBox: null },
    backline: { drums: null, guitarAmp: null, bassAmp: null, keyboard: null, notes: null },
    facilities: { parking: null, waitingRoom: null, accessibility: null },
    latitude: null, longitude: null, lastCheckedAt: null, verificationStatus: "unverified", accent: "pink",
  },
  {
    slug: "the-mascagni",
    name: "The Mascagni",
    type: "라이브 클럽 및 카페",
    district: "마포구",
    area: "상수",
    neighborhood: "상수동",
    address: "서울특별시 마포구 와우산로15길 29 지층(지하 1층)",
    nearestStation: "상수역",
    contact: "02-6954-7777 / 010-7678-9578",
    officialUrl: "https://www.instagram.com/mascagni_manager/",
    sourceUrl: "https://m.place.naver.com/restaurant/2028807710/menu/list",
    status: "운영 중",
    capacity: null,
    projectionScreen: "150인치 멀티비전",
    videoEquipment: "영상 촬영 10만원 옵션. 마이크 기본 2대, 추가 대당 1만원.",
    prices: { weekday: "월~목 시간당 10만원, 금 5시간 50만원", weekend: "토·일 7시간 80만원", weekdayMin: 100000, weekendMin: 800000, fridayMin: 500000, saturdayMin: 800000, sundayMin: 800000, rentalHours: "월~목 시간제 · 금 5시간 · 토·일 7시간", taxIncluded: false, notes: "월~목 시간당 10만원, 금 5시간 50만원, 토·일 7시간 80만원. VAT 별도. 영상·조명·음향 감독 비용 포함. 기본 마이크 2대, 추가 대당 1만원." },
    staff: { soundEngineer: true, lightingOperator: true, stageStaff: null, includedNotes: "음향·조명·영상 엔지니어", extraFee: null, notes: null },
    audio: { console: "베링거 12Ch 믹서", mainPa: "에릭 액티브 15인치 400W*400W, Inter 600W*600W, Dart 우퍼 1조", monitor: "미기재", wiredMic: "Shure KSM8, SM58, 젠하이저 E945, ", wirelessMic: "다라직 무선 와이리어스 2조", diBox: "미기재" },
    backline: { drums: null, guitarAmp: null, bassAmp: null, keyboard: null, notes: null },
    facilities: { parking: true, waitingRoom: null, accessibility: null },
    latitude: null, longitude: null, lastCheckedAt: "2026-11-21", verificationStatus: "unverified", accent: "slate",
  },
];

export const venueBySlug = (slug: string) => venues.find((venue) => venue.slug === slug);

export const formatWon = (value: number | null) =>
  value === null ? "확인 필요" : `${new Intl.NumberFormat("ko-KR").format(value)}원`;
