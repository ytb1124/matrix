export const CONSOLE_FILTERS = [
  ["M32/X32", "M32/X32"],
  ["Wing", "Wing"],
  ["Yamaha", "Yamaha"],
  ["Soundcraft", "Soundcraft"],
  ["other", "기타"],
] as const;

export type ConsoleType = "" | (typeof CONSOLE_FILTERS)[number][0];

const familyPatterns = {
  "M32/X32": /\b(?:m32|x32)/i,
  Wing: /\bwing\b|\bwingbk\b|윙/i,
  Yamaha: /yamaha|야마하/i,
  Soundcraft: /sound\s*craft|사운드\s*크래프트/i,
};

export function parseConsoleFilter(value: string | undefined): ConsoleType {
  if (value === "M32" || value === "X32") return "M32/X32";
  if (value === "SQ") return "other";
  return CONSOLE_FILTERS.find(([key]) => key === value)?.[0] ?? "";
}

export function consoleMatches(value: string | null, selected: ConsoleType): boolean {
  if (!selected) return true;
  if (!value?.trim() || /^(?:미기재|미확인|확인 필요|미공개)$/.test(value.trim())) return false;
  if (selected === "other") {
    return !Object.values(familyPatterns).some((pattern) => pattern.test(value));
  }
  return familyPatterns[selected].test(value);
}
