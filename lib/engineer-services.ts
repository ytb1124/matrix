export const liveServiceCategories = {
  foh: "라이브 믹싱 (콘솔 운용)",
  stage: "스테이지 크루 (무대 진행)",
  technician: "셋팅 혹은 철수",
  other: "기타",
};
export const serviceCategoryGroups = [
  { label: "담당 업무", categories: ["foh", "stage", "technician", "other"] },
] as const;
export const liveServiceModes = { onsite: "현장 참여", hybrid: "사전 준비 + 현장 참여" };
export const livePriceUnits = { day: "일 · 현장 투입", session: "회 · 공연", hour: "시간", project: "건 · 프로젝트 / 투어" };
export const liveAddonUnits = { day: "일", hour: "시간", session: "회", project: "건" };
// Keep historical labels for reading saved profiles without reclassifying old rates.
export const serviceCategories = { mixing: "믹싱 (이전 등록)", mastering: "마스터링 (이전 등록)", recording: "레코딩 (이전 등록)", monitor: "모니터 · IEM 운영 (이전 등록)", system_tuning: "음향 시스템 설계 · 튜닝 (이전 등록)", rf: "RF · 무선 주파수 관리 (이전 등록)", backline: "백라인 · 악기 테크 (이전 등록)", ...liveServiceCategories };
export const serviceModes = { remote: "온라인 작업 (이전 등록)", ...liveServiceModes };
export const basePriceTypes = { fixed: "정액", from: "시작가" };
export const priceTypes = { fixed: "정액", from: "시작가", quote: "별도 협의" };
export const priceUnits = { track: "곡", hour: "시간", day: "일", project: "건", session: "회" };
export const eventTypes = { concert: "단독 · 1일 공연", festival: "페스티벌", corporate: "행사 · 기업 이벤트", tour: "투어 · 다일 공연", broadcast: "방송 · 스트리밍", other: "기타 현장" };
export const addonKinds = { setup: "별도 셋업 · 철수", rehearsal: "별도 리허설 · 사전 소집", overtime: "기준 시간 초과 투입", travel: "출장 · 교통", accommodation: "숙박", equipment: "장비 · 추가 인력", other: "기타 현장 조건" };
export const taxTypes = { included: "부가세 포함", excluded: "부가세 별도", discuss: "부가세 여부 협의" };
export const careerTypes = { freelance: "프리랜서", fulltime: "정규직", contract: "계약 · 프로젝트", parttime: "파트타임", other: "기타" };
export type PriceType = keyof typeof priceTypes;
export type PriceUnit = keyof typeof priceUnits;
export type ServiceAddon = { id: string; kind: keyof typeof addonKinds; label: string; priceType: PriceType | "included"; amount: number | null; unit: PriceUnit; note: string };
export type EngineerService = { id: string; title: string; customCategory?: string; category: keyof typeof serviceCategories; mode: keyof typeof serviceModes; priceType: PriceType; amount: number | null; unit: PriceUnit; eventTypes: (keyof typeof eventTypes)[]; scope: string; requirements: string; includedHours: number | null; trackLimit: number | null; revisions: number | null; turnaroundDays: number | null; tax: keyof typeof taxTypes; addons: ServiceAddon[] };
export type CareerEntry = { id: string; organization: string; role: string; type: keyof typeof careerTypes; start: string; end: string; current: boolean; description: string; url: string };
export const newEngineerService = (): EngineerService => ({ id: crypto.randomUUID(), title: liveServiceCategories.foh, customCategory: "", category: "foh", mode: "onsite", priceType: "fixed", amount: null, unit: "day", eventTypes: [], scope: "", requirements: "", includedHours: null, trackLimit: null, revisions: null, turnaroundDays: null, tax: "discuss", addons: [] });
export function needsLiveServiceReview(service: EngineerService): boolean {
  return !Object.hasOwn(liveServiceCategories, service.category) ||
    !Object.hasOwn(liveServiceModes, service.mode) || service.unit === "track" ||
    service.trackLimit != null || service.revisions != null || service.turnaroundDays != null ||
    (Array.isArray(service.addons) && service.addons.some((addon) => addon.unit === "track"));
}
/** Explicit conversion never carries a per-track amount over to a day rate. */
export function convertToLiveService(service: EngineerService, category: keyof typeof liveServiceCategories): EngineerService {
  return {
    ...service, category, customCategory: "", title: liveServiceCategories[category], mode: "onsite",
    priceType: "fixed", amount: null, unit: "day", includedHours: null,
    trackLimit: null, revisions: null, turnaroundDays: null,
    addons: service.addons.map((addon) => addon.unit === "track"
      ? { ...addon, priceType: "quote", amount: null, unit: "day" } : { ...addon }),
  };
}
export function liveRateUnitChange(value: { unit: PriceUnit }, unit: keyof typeof livePriceUnits): Pick<EngineerService, "unit"> & Partial<Pick<EngineerService, "priceType" | "amount">> {
  return value.unit === "track" ? { unit, priceType: "fixed", amount: null } : { unit };
}
export const newCareerEntry = (): CareerEntry => ({ id: crypto.randomUUID(), organization: "", role: "프리랜서 엔지니어", type: "freelance", start: "", end: "", current: false, description: "", url: "" });
export function safeProfileLink(value: string): string | null { try { const url = new URL(value); return ["https:", "http:"].includes(url.protocol) ? url.href : null; } catch { return null; } }
export function normalizeContactInput(value: string): string {
  const text = value.trim();
  if (/^[^:\s?@]+@[^:\s?@]+\.[^:\s?@]+$/.test(text)) return `mailto:${text}`;
  if (/^\+?[0-9][0-9 ()-]{6,24}$/.test(text)) {
    const phone = text.replace(/[ ()-]/g, '');
    if (/^\+?\d{7,15}$/.test(phone)) return `tel:${phone}`;
  }
  // Accept the common editor input "example.com" without requiring a scheme.
  if (/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}(?::\d{1,5})?(?:[/?#][^\s]*)?$/i.test(text)) return `https://${text}`;
  return text;
}
export function safeContactLink(value: string): string | null {
  const text = normalizeContactInput(value);
  const url = safeProfileLink(text); if (url) return url;
  if (/^tel:\+?\d{7,15}$/.test(text)) return text;
  return /^mailto:[^:\s?@]+@[^:\s?@]+\.[^:\s?@]+$/i.test(text) ? text : null;
}
/** Only published chat URLs can open a chat; Kakao login IDs cannot be used as chat links. */
export function safeKakaoChatLink(value: string): string | null {
  const safe = safeProfileLink(value);
  if (!safe) return null;
  const url = new URL(safe);
  if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
  const openChat = url.hostname === "open.kakao.com" && /^\/o\/[a-zA-Z0-9_-]+\/?$/.test(url.pathname);
  const channelChat = url.hostname === "pf.kakao.com" && /^\/_[a-zA-Z0-9]+\/chat\/?$/.test(url.pathname);
  return openChat || channelChat ? url.href : null;
}
type ChatProfileLink = { kind: string; label: string; url: string };
export function isKakaoChatProfileLink(link: ChatProfileLink): boolean {
  return /^kakaotalk$/i.test(link.kind ?? "") || Boolean(safeKakaoChatLink(link.url));
}
export function engineerKakaoChatUrl(links: ChatProfileLink[], contactUrl = ""): string {
  return links.find((link) => /^kakaotalk$/i.test(link.kind ?? ""))?.url
    ?? links.find(isKakaoChatProfileLink)?.url ?? safeKakaoChatLink(contactUrl) ?? "";
}
/** Store the separate editor field in existing links so drafts and reviewed updates share it. */
export function withEngineerKakaoChat(links: ChatProfileLink[], url: string): ChatProfileLink[] {
  return [...links.filter((link) => !isKakaoChatProfileLink(link)),
    ...(url.trim() ? [{ kind: "KakaoTalk", label: "카카오톡 오픈채팅", url: url.trim() }] : [])];
}
export function serviceCategoryLabel(service: EngineerService): string {
  return service.category === 'other' && service.customCategory?.trim()
    ? service.customCategory.trim() : serviceCategories[service.category];
}
export function formatServicePrice(value: { priceType: PriceType | "included"; amount: number | null; unit: PriceUnit }): string {
  if (value.priceType === "included") return "기본 요금에 포함";
  if (value.priceType === "quote" || value.amount == null) return "별도 협의";
  return `${value.amount.toLocaleString("ko-KR")}원${value.priceType === "from" ? "부터" : ""} / ${priceUnits[value.unit]}`;
}
export function serviceSummary(value: EngineerService): string {
  return [value.includedHours != null ? `${value.includedHours}시간 기준` : "", value.trackLimit != null ? `최대 ${value.trackLimit}트랙` : "", value.revisions != null ? `수정 ${value.revisions}회` : "", value.turnaroundDays != null ? `작업 ${value.turnaroundDays}일` : ""].filter(Boolean).join(" · ");
}
export function normalizeServices(value: unknown): EngineerService[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item) => item && typeof item === "object" && typeof item.title === "string" && Object.hasOwn(serviceCategories, item.category)).map((item) => ({ ...item, customCategory: typeof item.customCategory === "string" ? item.customCategory.trim() : "", eventTypes: Array.isArray(item.eventTypes) ? item.eventTypes.filter((key: string) => Object.hasOwn(eventTypes, key)) : [], addons: Array.isArray(item.addons) ? item.addons : [] }));
}
export function normalizeCareer(value: unknown): CareerEntry[] { return Array.isArray(value) ? value.filter((item) => item && typeof item === "object" && typeof item.role === "string" && typeof item.organization === "string") : []; }
export function validateEngineerOfferings(services: EngineerService[], career: CareerEntry[], { requirePrices = true }: { requirePrices?: boolean } = {}): void {
  if (!Array.isArray(services) || services.length > 12) throw new Error("서비스는 최대 12개까지 등록할 수 있습니다.");
  const text = (value: unknown, max: number, label: string, required = false) => { if (typeof value !== "string" || value.length > max || (required && !value.trim())) throw new Error(`${label} 항목을 확인해 주세요.`); };
  const choice = (value: string, choices: Record<string, string>, label: string) => { if (!Object.hasOwn(choices, value)) throw new Error(`${label} 항목을 다시 선택해 주세요.`); };
  const prices = (value: { priceType: string; amount: number | null; unit: string }, addon = false) => {
    choice(value.priceType, addon ? { ...priceTypes, included: "포함" } : priceTypes, "요금 방식"); choice(value.unit, priceUnits, "요금 단위");
    if (!addon && requirePrices && value.priceType === "quote") throw new Error("공개할 업무별 기본 가격을 입력해 주세요. 별도 협의만으로 등록할 수 없습니다.");
    const emptyDraftPrice = !addon && !requirePrices && value.amount === null;
    if (!emptyDraftPrice && ["fixed", "from"].includes(value.priceType) && (!Number.isSafeInteger(value.amount) || value.amount! <= 0 || value.amount! > 100_000_000)) throw new Error("요금은 1원부터 1억 원까지 정수로 입력해 주세요.");
    if (["quote", "included"].includes(value.priceType) && value.amount !== null) throw new Error("협의 또는 포함 요금에는 금액을 입력하지 않습니다.");
  };
  const ids = new Set<string>();
  services.forEach((service) => {
    text(service.id, 80, "서비스 ID", true); if (ids.has(service.id)) throw new Error("서비스 ID가 중복되었습니다."); ids.add(service.id);
    text(service.title, 80, "서비스 이름", true); text(service.scope, 1200, "포함 범위"); text(service.requirements, 1000, "작업 조건");
    choice(service.category, serviceCategories, "서비스 종류");
    if (needsLiveServiceReview(service)) throw new Error(`‘${service.title}’ 항목을 라이브 현장 요금으로 전환한 뒤 금액과 작업 범위를 다시 확인해 주세요.`);
    if (service.category === 'other') text(service.customCategory ?? "", 80, "기타 업무 분류", requirePrices);
    choice(service.category, liveServiceCategories, "라이브 담당 업무"); choice(service.mode, liveServiceModes, "참여 방식"); choice(service.tax, taxTypes, "부가세"); prices(service);
    if (!Array.isArray(service.eventTypes) || service.eventTypes.length > 6) throw new Error("공연 형태를 확인해 주세요.");
    service.eventTypes.forEach((key) => choice(key, eventTypes, "공연 형태"));
    for (const [key, max] of [["includedHours", 24], ["trackLimit", 9999], ["revisions", 99], ["turnaroundDays", 365]] as const) {
      const value = service[key]; if (value !== null && (!Number.isInteger(value) || value < (key === "revisions" ? 0 : 1) || value > max)) throw new Error("기준 시간·트랙 수·수정 횟수·작업 기간을 확인해 주세요.");
    }
    if (!Array.isArray(service.addons) || service.addons.length > 8) throw new Error("추가 조건은 서비스당 최대 8개입니다.");
    service.addons.forEach((addon) => { text(addon.id, 80, "추가 조건 ID", true); text(addon.label, 80, "추가 조건 이름", true); text(addon.note, 500, "추가 조건 설명"); choice(addon.kind, addonKinds, "추가 조건"); prices(addon, true); });
  });
  if (!Array.isArray(career) || career.length > 25) throw new Error("경력은 최대 25개까지 등록할 수 있습니다.");
  career.forEach((item) => {
    text(item.id, 80, "경력 ID", true); text(item.organization, 120, "회사·팀"); text(item.role, 120, "경력 역할", true); text(item.description, 1500, "경력 설명"); text(item.url, 2000, "경력 링크"); choice(item.type, careerTypes, "근무 형태");
    for (const value of [item.start, item.end]) if (value && !/^(19|20|21)\d{2}-(0[1-9]|1[0-2])$/.test(value)) throw new Error("경력 날짜는 연월로 입력해 주세요.");
    if (typeof item.current !== "boolean" || (item.current && item.end) || (item.start && item.end && item.end < item.start)) throw new Error("경력 시작·종료 기간을 확인해 주세요.");
    if (item.url && !safeProfileLink(item.url)) throw new Error("경력 링크는 http 또는 https 주소를 입력해 주세요.");
  });
}
export function offeringReviewText(services: EngineerService[]): string { return services.map((s) => `${s.title} · ${serviceCategoryLabel(s)} · ${serviceModes[s.mode]} · ${s.eventTypes.map((key) => eventTypes[key]).join(" / ")} · ${formatServicePrice(s)}${serviceSummary(s) ? ` · ${serviceSummary(s)}` : ""}\n${s.scope}\n${s.addons.map((a) => `${a.label}: ${formatServicePrice(a)} ${a.note}`).join("\n")}\n${taxTypes[s.tax]} · ${s.requirements}`).join("\n\n") || "등록된 서비스 없음"; }

export function validateEngineerPublication(profile: {
  display_name: string;
  profile_image_url?: string | null;
  contact_url?: string;
  links?: { kind: string; url: string }[];
  services: EngineerService[];
}): void {
  const missing: string[] = [];
  if (!profile.display_name.trim()) missing.push('이름');
  if (!profile.profile_image_url || !safeProfileLink(profile.profile_image_url)) missing.push('프로필 사진');
  const direct = profile.contact_url?.trim();
  const contacts = direct ? [direct] : (profile.links ?? []).filter((link) => /^(contact|email|phone|tel|연락처)$/i.test(link.kind.trim())).map((link) => link.url);
  if (!contacts.some((url) => safeContactLink(url))) missing.push('공개 연락처 (전화번호·이메일·연락 링크)');
  if (!profile.services.length) missing.push('업무별 가격 (1개 이상)');
  if (missing.length) throw new Error(`필수 항목을 입력해 주세요: ${missing.join(', ')}`);
  validateEngineerOfferings(profile.services, []);
}
