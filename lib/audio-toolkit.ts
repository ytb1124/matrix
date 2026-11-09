import { getEngineers } from "./engineer-data";

type AudioTool = {
  id: string;
  name: string;
  thumbnail: string;
  subtitle?: string;
  href: string;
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
    overviewHref: "https://taebin.link/ko/projects/spatial-renderer-system-identification",
    description: "유명 제조사의 패닝 알고리즘을 구현한 이머시브 프로세서입니다.",
    developerId: "173b85bb-d701-41f4-88c5-07514dbde825",
    developerName: "유태빈",
  },
  {
    id: "trackform",
    name: "Trackform",
    thumbnail: "/toolkit-thumbnails/trackform.png",
    subtitle: "Audio to MIDI Converter",
    href: "https://taebin.link/ko/projects/audio-to-midi-system",
    downloadHref: "https://github.com/ytb1124/audio-to-midi/releases/tag/v0.3.0",
    description: "오디오를 MIDI로 변환하고, 편집·미리 듣기·MIDI 내보내기를 지원하는 도구입니다.",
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
