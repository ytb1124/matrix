import type { EngineerService } from "./engineer-services";

// Directory labels stay short; saved service keys and profile text stay intact.
export const directoryServiceLabels = {
  foh: "라이브 믹싱",
  stage: "무대 진행",
  technician: "설치·철수",
  other: "기타",
  mixing: "믹싱",
  mastering: "마스터링",
  recording: "레코딩",
  monitor: "모니터·IEM",
  system_tuning: "시스템 설계·튜닝",
  rf: "RF 관리",
  backline: "백라인",
} satisfies Record<EngineerService["category"], string>;

export const directoryEventLabels = {
  concert: "단독 공연",
  festival: "페스티벌",
  corporate: "행사",
  tour: "투어",
  broadcast: "방송·스트리밍",
  other: "기타",
} satisfies Record<EngineerService["eventTypes"][number], string>;

export const normalizeFilterText = (value: string) => value.normalize("NFKC").toLocaleLowerCase().replace(/\s+/g, "");

function aliasLabels(groups: Record<string, string[]>, normalize = normalizeFilterText): Map<string, string> {
  return new Map(Object.entries(groups).flatMap(([label, aliases]) =>
    [label, ...aliases].map((alias) => [normalize(alias), label] as const)));
}

// Engineers type roles freely; the filter groups them into a few work areas.
// Anything not listed falls into "기타" so the list stays short.
const roleGroups = {
  "음향 엔지니어": ["Sound Engineer", "라이브 음향", "Live Sound", "live sound engineer", "콘서트 음향"],
  "라이브 믹싱 (FOH)": ["라이브 믹싱", "라이브 믹싱 (콘솔 운용)", "Live Mix", "FOH"],
  "모니터 믹싱": ["Monitor Mixing", "모니터 엔지니어"],
  "시스템 · RF": ["시스템 엔지니어", "System Engineering", "System Engineer", "RF 관리", "RF Coordination"],
  "음향 감독 · 디자인": ["음향감독", "음향 감독", "음향디자인", "음향 디자인", "뮤지컬 음향디자인", "Sound Designer"],
  "무대 · 설치": ["무대 진행", "스테이지 크루 (무대 진행)", "스테이지 크루", "Stage", "stage crew", "설치·철수", "셋팅 혹은 철수", "셋업·철수", "세팅·철수"],
};
const roleOrder = [...Object.keys(roleGroups), "기타"];
const roleLabels = aliasLabels(roleGroups);
const genreGroups = {
  "밴드 · 록 · 인디": ["밴드", "밴드음악", "Band", "록", "락", "Rock", "인디", "Indie", "Indie Rock", "인디록", "인디락", "인디밴드", "펑크록", "Punk Rock", "메탈", "Metal", "Alternative Rock", "얼터너티브 록"],
  "팝 · 발라드": ["팝", "Pop", "K-pop", "케이팝", "K팝", "J-pop", "제이팝", "가요", "발라드", "Ballad", "Pop Ballad"],
  "어쿠스틱 · 포크": ["어쿠스틱", "Acoustic", "포크", "Folk", "싱어송라이터", "Singer-Songwriter", "통기타"],
  "재즈 · 블루스": ["재즈", "Jazz", "블루스", "Blues", "Fusion Jazz", "퓨전 재즈"],
  "힙합 · R&B": ["힙합", "Hip-hop", "랩", "Rap", "R&B", "RnB", "알앤비", "알엔비", "Soul", "소울"],
  "일렉트로닉 · EDM": ["일렉트로닉", "Electronic", "EDM", "전자음악", "테크노", "Techno", "하우스", "House", "DJ"],
  "클래식": ["Classical", "클래식 음악", "오케스트라", "Orchestra", "실내악"],
  "국악": ["전통음악", "퓨전국악", "Traditional Korean Music"],
  "예배 · CCM": ["가스펠", "Gospel", "CCM", "Praise", "예배", "워십", "Worship", "워십 사운드", "교회음향", "교회조명", "찬양"],
  "뮤지컬 · 연극": ["뮤지컬", "Musical", "뮤지컬 음향", "연극", "Theater", "Theatre", "연극·뮤지컬", "연극/뮤지컬"],
  "라이브 공연": ["라이브", "Live", "Live Sound", "공연", "공연음향", "공연조명", "라이브 음향", "콘서트", "Concert", "페스티벌", "Festival"],
  "행사 · 전시": ["행사", "기업행사", "기업 행사·컨퍼런스", "Event", "Corporate Event", "컨퍼런스", "Conference", "행사음향", "행사조명", "팬미팅", "Fan Meeting", "전시", "Exhibition"],
  "방송 · 녹음": ["방송", "Broadcast", "녹음", "Recording", "레코딩", "라이브 방송", "스트리밍", "Streaming", "스튜디오", "Studio", "믹싱", "Mixing", "마스터링", "Mastering"],
};
const normalizeGenre = (value: string) => normalizeFilterText(value).replace(/[_\p{Pd}]/gu, "");
const genreAliases = aliasLabels(genreGroups, normalizeGenre);
const genreOrder = [...Object.keys(genreGroups), "기타"];

export const directoryRoleLabel = (value: string) => value.trim() ? roleLabels.get(normalizeFilterText(value)) ?? "기타" : "";

export function directoryGenreLabels(values: string[]): string[] {
  const labels = new Set<string>();
  for (const value of values) {
    const exact = genreAliases.get(normalizeGenre(value));
    if (exact) {
      labels.add(exact);
      continue;
    }
    for (const tag of value.normalize("NFKC").split(/[·ㆍ,/|;+\n]+|\s+&\s+/u)) {
      const key = normalizeGenre(tag);
      if (key) labels.add(genreAliases.get(key) ?? "기타");
    }
  }
  return [...labels];
}

export function directoryGenreOptions(values: string[]): [string, string][] {
  const used = new Set(directoryGenreLabels(values));
  return genreOrder.filter((label) => used.has(label)).map((label) => [normalizeFilterText(label), label]);
}

export function directoryCertificationLabel(value: string): string {
  const name = normalizeFilterText(value).replace(/\((?:19|20)\d{2}년?\)$/, "");
  const soundGrade = /^(?:무대예술전문인(?:무대)?음향|무대음향)(?:([1-3])급|\(([1-3])급\))$/.exec(name);
  if (soundGrade) return `무대예술전문인 무대음향 ${soundGrade[1] ?? soundGrade[2]}급`;
  if (/^운전면허증?1종보통$/.test(name)) return "운전면허 1종 보통";
  return value.trim();
}

export function directoryTextOptions(values: string[], labelFor: (value: string) => string): [string, string][] {
  const options = new Map<string, string>();
  for (const value of values) {
    const label = labelFor(value);
    const key = normalizeFilterText(label);
    if (key && !options.has(key)) options.set(key, label);
  }
  return [...options].sort((a, b) => a[1].localeCompare(b[1], "ko"));
}

/** Role filter options in a fixed work-area order; only groups someone actually uses appear. */
export function directoryRoleOptions(values: string[]): [string, string][] {
  const used = new Set(values.map(directoryRoleLabel).filter(Boolean));
  return roleOrder.filter((label) => used.has(label)).map((label) => [normalizeFilterText(label), label]);
}
