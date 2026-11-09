import { normalizeContactInput, safeProfileLink } from "./engineer-services.ts";

export const projectCategories = { live: "공연 · 라이브", music: "음반 · 음악 제작", research: "연구 · 기술", other: "기타 프로젝트" } as const;
export type EngineerCredit = {
  artist: string; project: string; role: string; venue: string; date: string;
  description: string; url: string; featured?: boolean;
  category?: keyof typeof projectCategories; imageUrl?: string; roleDescription?: string;
  resources?: Array<{ label: string; url: string }>;
};
export const engineerHomepagePath = (slug: string) => `/e/${encodeURIComponent(slug)}`;
export function normalizeCredits(value: unknown): EngineerCredit[] {
  if (!Array.isArray(value)) return [];
  const text = (value: unknown) => typeof value === "string" ? value : "";
  return value.filter((item) => item && typeof item === "object" && !Array.isArray(item)).map((item) => ({
    artist: text(item.artist), project: text(item.project), role: text(item.role), venue: text(item.venue), date: text(item.date),
    description: text(item.description), url: normalizeContactInput(text(item.url)), featured: item.featured === true,
    category: Object.hasOwn(projectCategories, item.category) ? item.category : "live",
    imageUrl: normalizeContactInput(text(item.imageUrl)), roleDescription: text(item.roleDescription),
    resources: Array.isArray(item.resources) ? item.resources.filter((link: unknown) => link && typeof link === "object")
      .map((link: Record<string, unknown>) => ({ label: text(link.label), url: normalizeContactInput(text(link.url)) })) : [],
  }));
}
export function validateCredits(items: EngineerCredit[]): void {
  for (const item of items) {
    if (item.imageUrl && !safeProfileLink(item.imageUrl)) throw new Error("프로젝트 이미지에 올바른 http 또는 https 주소를 입력해 주세요.");
    if (item.url && !safeProfileLink(item.url)) throw new Error("프로젝트 관련 링크에 올바른 http 또는 https 주소를 입력해 주세요.");
    for (const link of item.resources ?? []) {
      if ((link.label || link.url) && (!link.label.trim() || !safeProfileLink(link.url))) throw new Error("프로젝트 자료의 표시 이름과 올바른 http 또는 https 주소를 입력해 주세요.");
    }
  }
}

export type ProfileLink = { kind: string; label: string; url: string };
export type ProfileGear = { category: string; name: string };
export type EngineerCertification = { name: string; issuer: string; date: string };

export function normalizeCertifications(value: unknown): EngineerCertification[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item) => item && typeof item === "object" && typeof item.name === "string")
    .map((item) => ({ name: item.name.trim(), issuer: typeof item.issuer === "string" ? item.issuer.trim() : "", date: typeof item.date === "string" ? item.date.trim() : "" }));
}

export function validateCertifications(items: EngineerCertification[]): void {
  if (items.length > 25) throw new Error("자격증은 최대 25개까지 등록할 수 있습니다.");
  for (const item of items) {
    if (!item.name || item.name.length > 120 || item.issuer.length > 120) throw new Error("자격증명과 발급기관은 120자 이내로 입력해 주세요. 자격증명은 필수입니다.");
    if (item.date && (!/^(19|20|21)\d{2}-\d{2}-\d{2}$/.test(item.date) || !Number.isFinite(Date.parse(item.date)) || new Date(item.date).toISOString().slice(0, 10) !== item.date)) throw new Error("자격증 취득일을 확인해 주세요.");
  }
}

function textArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map((item) => String(item).trim()).filter(Boolean) : [];
}

export function uniqueText(values: string[]): string[] {
  const seen = new Set<string>();
  return values.filter((value) => {
    const key = value.trim().toLocaleLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function profileRegion(row: Record<string, unknown>): string {
  const region = typeof row.region === "string" ? row.region.trim() : "";
  return uniqueText([...region.split(/[·,]/).map((item) => item.trim()), ...textArray(row.activity_areas)]).join(" · ");
}

export function profileSkills(row: Record<string, unknown>): string[] {
  return uniqueText([...textArray(row.skills), ...textArray(row.specialties)]);
}

export function profileLinks(row: Record<string, unknown>): ProfileLink[] {
  const modern = Array.isArray(row.links) ? row.links.filter((item): item is ProfileLink => Boolean(item && typeof item === "object" && typeof item.url === "string" && item.url.trim())) : [];
  const legacy = [
    { kind: "Contact", label: "연락 링크", url: row.contact_url },
    { kind: "Instagram", label: "SNS", url: row.sns_url },
    { kind: "Portfolio", label: "Portfolio", url: row.portfolio_url },
  ].filter((item): item is ProfileLink => typeof item.url === "string" && Boolean(item.url.trim()));
  const seen = new Set<string>();
  return [...modern, ...legacy].map((item) => ({ ...item,
    url: /^instagram$/i.test(item.kind) && /^@?[a-z0-9._]{1,30}$/i.test(item.url.trim()) && !item.url.trim().includes("/")
      ? `https://www.instagram.com/${item.url.trim().replace(/^@/, "")}/` : normalizeContactInput(item.url),
  })).filter((item) => {
    const key = item.url.trim().replace(/\/$/, "").toLocaleLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function activityAreas(region: string): string[] {
  return uniqueText(region.split(/[·,]/).map((item) => item.trim()));
}

export function legacyLinkUrls(links: ProfileLink[]) {
  const find = (kinds: string[]) => links.find((link) => kinds.includes(link.kind.trim().toLocaleLowerCase()))?.url.trim() || "";
  return {
    contact_url: find(["contact", "email", "phone", "tel", "연락처", "전화"]) || find(["kakaotalk"]),
    sns_url: find(["instagram", "youtube", "soundcloud", "linkedin", "sns"]),
    portfolio_url: find(["portfolio", "website", "포트폴리오"]),
  };
}

export function gearCategory(value: string): string {
  const category = value.trim();
  const lower = category.toLocaleLowerCase();
  if (!category || lower === "other" || category === "기타") return "기타";
  if (["console", "콘솔", "mixer", "믹서"].includes(lower)) return "Console";
  if (["wireless", "무선", "wireless mic", "무선 마이크"].includes(lower)) return "Wireless";
  if (lower === "dsp") return "DSP";
  if (["recording", "레코딩", "녹음"].includes(lower)) return "Recording";
  return category;
}

export function groupedGear(items: ProfileGear[]): Array<{ category: string; names: string[] }> {
  const groups = new Map<string, string[]>();
  for (const item of items) {
    const name = item.name?.trim();
    if (!name) continue;
    const category = gearCategory(item.category ?? "");
    const names = groups.get(category) ?? [];
    if (!names.some((existing) => existing.toLocaleLowerCase() === name.toLocaleLowerCase())) names.push(name);
    groups.set(category, names);
  }
  return [...groups].map(([category, names]) => ({ category, names }));
}
