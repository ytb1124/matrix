import { getEngineers } from "./engineer-data";
import type { Locale } from "./i18n";

type AudioTool = {
  id: string;
  name: string;
  thumbnail: string;
  subtitle?: string;
  href: string;
  tutorialHref?: string | Readonly<Record<Locale, string>>;
  overviewHref?: string;
  downloadHref?: string;
  description: string;
  developerId: string;
  developerName: string;
};

export const audioTools: readonly AudioTool[] = [
  {
    id: "stereo-microphone",
    name: "Stereo Microphone",
    thumbnail: "/toolkit-thumbnails/stereo-microphone.jpg",
    href: "/files/audio-toolkit/stereo-microphone.html",
    description: "스테레오 마이크 배치와 SRA를 계산하고, 현장 사진에 집음 범위를 겹쳐 확인합니다. 마이크 모델별 콘솔 게인 계산도 지원합니다.",
    developerId: "c664faf8-1444-44d3-b81d-2a1c271d7d8f",
    developerName: "곽성민",
  },
  {
    id: "unison-audio",
    name: "UNISON Audio",
    thumbnail: "/toolkit-thumbnails/unison-audio.jpg",
    href: "/files/audio-toolkit/unison-audio.html",
    description: "공연용 큐 리스트와 사운드 패드를 구성하고, 오디오 출력 장치와 채널을 지정해 재생합니다.",
    developerId: "4c4a0c9e-a899-4f7f-bbed-ab31eb560204",
    developerName: "장원두",
  },
  {
    id: "tutti",
    name: "TUTTI",
    thumbnail: "/toolkit-thumbnails/tutti.jpg",
    subtitle: "Immersive Processor",
    href: "https://taebin.link/tutti/",
    tutorialHref: "https://youtu.be/c9AyIaGlUN0",
    overviewHref: "https://taebin.link/ko/projects/spatial-renderer-system-identification",
    description: "유명 제조사의 패닝 알고리즘을 구현한 이머시브 프로세서입니다.",
    developerId: "173b85bb-d701-41f4-88c5-07514dbde825",
    developerName: "유태빈",
  },
  {
    id: "trackform",
    name: "Passaggio",
    thumbnail: "/toolkit-thumbnails/passaggio.webp",
    subtitle: "Audio to MIDI Converter",
    href: "https://taebin.link/ko/projects/passaggio",
    tutorialHref: { ko: "https://youtu.be/PsU7oFiptLc", en: "https://youtu.be/6WiqEygASok" },
    downloadHref: "https://github.com/ytb1124/passaggio/releases/tag/v0.3.1",
    description: "오디오를 MIDI로 변환하고, 편집·미리 듣기·MIDI 내보내기를 지원하는 도구입니다.",
    developerId: "173b85bb-d701-41f4-88c5-07514dbde825",
    developerName: "유태빈",
  },
  {
    id: "ponte",
    name: "Ponte",
    thumbnail: "/toolkit-thumbnails/ponte.webp",
    subtitle: "AES67 Virtual Sound Card for macOS",
    href: "https://github.com/ytb1124/ponte/tree/v0.1.1#readme",
    downloadHref: "https://github.com/ytb1124/ponte/releases/tag/v0.1.1",
    description: "Ponte는 DVS(Dante Virtual Soundcard)처럼 Mac을 가상 사운드카드로 쓰는 무료 앱입니다. AES67로 최대 64채널씩 주고받을 수 있고, Mac에서 보내는 오디오는 Dante Controller 목록에 표시됩니다. Brooklyn II, Brooklyn 3, Broadway, Dante HC, Dante IP Core, Dante PCIe 기반 Dante 장비 중 AES67을 지원하는 모델은 AES67 모드를 켜면 Ponte와 오디오를 주고받을 수 있습니다.",
    developerId: "173b85bb-d701-41f4-88c5-07514dbde825",
    developerName: "유태빈",
  },
  {
    id: "sound-tools",
    name: "Sound Tools",
    thumbnail: "/toolkit-thumbnails/sound-tools.jpg",
    subtitle: "Live Sound Toolkit",
    href: "/files/audio-toolkit/sound-tools.html",
    description: "신호 발생, RTA·스펙트로그램 분석, 위상 확인, 큐 재생, 스테이지 플롯 등 공연 준비와 운영에 필요한 도구를 제공합니다.",
    developerId: "8fa9f4f3-ce30-4208-a280-94bdf21efb56",
    developerName: "안유림",
  },
];

type ExternalAudioTool = {
  id: string;
  name: string;
  href: string;
  provider: string;
  environment: string;
  description: string;
};

// Link to the publisher's current product page so installation and licensing
// information remains with the provider rather than a copied download.
export const externalAudioTools: readonly ExternalAudioTool[] = [
  {
    id: "mixing-station",
    name: "Mixing Station",
    href: "https://mixingstation.app/",
    provider: "David Schumann",
    environment: "iOS · Android · Windows · macOS · Linux · 오프라인 체험 / 플랫폼별 라이선스",
    description: "X32, M32, XR18 등 지원 디지털 콘솔을 원격 제어합니다. 오프라인 모드에서 콘솔 연결 없이 조작을 익힐 수 있습니다.",
  },
  {
    id: "soundbase-coord",
    name: "SoundBase Coord",
    href: "https://soundbase.app/coord",
    provider: "SoundBase",
    environment: "웹 브라우저 · 무료 계정으로 시작 / Windows·macOS 데스크톱 앱 제공",
    description: "무선 마이크와 인이어 모니터의 모델·대역을 입력해 함께 사용할 주파수 조합을 계산하고, 공연장 RF 스캔 데이터를 반영할 수 있습니다.",
  },
  {
    id: "ridermaker",
    name: "Ridermaker",
    href: "https://ridermaker.com/",
    provider: "Ridermaker",
    environment: "웹 브라우저 · 무료 PDF 출력 / 유료 확장 기능",
    description: "악기와 음향 장비를 배치해 스테이지 플롯과 인풋 리스트를 만들고, 공연장에 보낼 테크니컬 라이더를 PDF로 내보냅니다.",
  },
  {
    id: "church-live-pro",
    name: "Church Live Pro",
    href: "https://churchlivepro.com/",
    provider: "최가이버",
    environment: "Windows · macOS · 베타 무료 / 유료 전환 예정",
    description: "가사·성경·PPT 화면과 녹화·송출, 디지털 믹서와 휴대폰 원격 제어를 한곳에서 운영하는 국내 개인 개발 예배 통합 프로그램입니다.",
  },
  {
    id: "ring-out",
    name: "Ring Out",
    href: "https://duskaudio.com/plugins/ring-out/",
    provider: "Dusk Audio",
    environment: "Windows · macOS · Linux · 무료 오픈소스",
    description: "최대 20개의 자동 노치 필터로 피드백 주파수를 억제하는 플러그인입니다. 사전 링아웃과 수동 CATCH를 지원하며, 오디오 호스트에서 사용합니다.",
  },
];

export const planningTools = [
  { name: "라이더 작업실", href: "/tools/rider", description: "연주자별 장비 요청, Ridermaker 무대도, 인풋 리스트를 공연장에 보낼 PDF로 정리하세요." },
  { name: "공연 손익분기 계산기", href: "/tools/break-even", description: "공연장 대관료와 제작비를 입력하고 손익분기 관객 수, 예상 손익과 팀별 부담금을 계산합니다." },
] as const;

export const audioToolCount = audioTools.length + externalAudioTools.length + planningTools.length;

export async function getAudioToolkit() {
  const engineers = await getEngineers();
  return audioTools.map(tool => {
    // Stable IDs keep the credit linked when a public profile changes its slug.
    // Private or withdrawn profiles must never receive a public profile link.
    const developer = engineers.find(engineer => engineer.id === tool.developerId);
    return { ...tool, developerName: developer?.displayName || tool.developerName,
      developerHref: developer ? `/engineers/${encodeURIComponent(developer.slug)}` : null };
  });
}
