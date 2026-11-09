"use client";

import { activityAreas, gearCategory, legacyLinkUrls, profileLinks, profileRegion, profileSkills, normalizeCertifications, validateCertifications, type EngineerCertification, normalizeCredits, validateCredits, type EngineerCredit } from "@/lib/engineer-profile";
import { liveServiceCategories, normalizeServices, normalizeCareer, normalizeContactInput, safeKakaoChatLink, engineerKakaoChatUrl, withEngineerKakaoChat, isKakaoChatProfileLink, validateEngineerOfferings, type EngineerService, type CareerEntry } from "@/lib/engineer-services";
import { EngineerProjectFields } from "@/components/engineer-project-fields";
import { EngineerOfferingFields } from "@/components/engineer-offering-fields";

export type { EngineerCredit } from "@/lib/engineer-profile";
export type EngineerGear = { category: string; name: string };
export type EngineerExperience = { venueId: string | null; venueName: string; role: string; period: string; projectName: string };
export type EngineerLink = { kind: string; label: string; url: string };
export type EngineerFieldsValue = {
  tagInputs?: { roles: string; genres: string; skills: string };
  display_name: string;
  headline: string;
  bio: string;
  region: string;
  career_start_year: number | null;
  roles: string[];
  activity_areas: string[];
  specialties: string[];
  genres: string[];
  skills: string[];
  equipment: EngineerGear[];
  credits: EngineerCredit[];
  venue_experiences: EngineerExperience[];
  links: EngineerLink[];
  contact_url: string;
  sns_url: string;
  portfolio_url: string;
  services: EngineerService[];
  career_history: CareerEntry[];
  certifications: EngineerCertification[];
};

export const blankEngineerFields: EngineerFieldsValue = {
  display_name: "", headline: "", bio: "", region: "", career_start_year: null,
  roles: [], activity_areas: [], specialties: [], genres: [], skills: [],
  equipment: [], credits: [], venue_experiences: [], links: [],
  contact_url: "", sns_url: "", portfolio_url: "",
  services: [], career_history: [], certifications: [],
};

const array = <T,>(value: unknown): T[] => Array.isArray(value) ? value as T[] : [];
export function normalizeEngineerFields(row: Record<string, unknown>): EngineerFieldsValue {
  const links = profileLinks(row);
  const contact = String(row.contact_url || legacyLinkUrls(links).contact_url || "");
  return {
    display_name: String(row.display_name ?? ""), headline: String(row.headline ?? ""),
    bio: String(row.bio ?? ""), region: profileRegion(row),
    career_start_year: typeof row.career_start_year === "number" ? row.career_start_year : null,
    roles: array<string>(row.roles), activity_areas: array<string>(row.activity_areas),
    specialties: array<string>(row.specialties), genres: array<string>(row.genres), skills: profileSkills(row),
    equipment: array<EngineerGear>(row.equipment), credits: normalizeCredits(row.credits),
    venue_experiences: array<EngineerExperience>(row.venue_experiences),
    links: links.filter((link) => safeKakaoChatLink(link.url) || normalizeContactInput(link.url) !== normalizeContactInput(contact)),
    contact_url: contact, sns_url: String(row.sns_url ?? ""),
    portfolio_url: String(row.portfolio_url ?? ""),
    services: normalizeServices(row.services), career_history: normalizeCareer(row.career_history),
    certifications: normalizeCertifications(row.certifications),
  };
}

export function engineerFieldsPayload(value: EngineerFieldsValue, { requirePrices = true }: { requirePrices?: boolean } = {}): EngineerFieldsValue {
  validateEngineerOfferings(value.services ?? [], value.career_history ?? [], {requirePrices});
  const certifications = normalizeCertifications(value.certifications).filter((item) => item.name || item.issuer || item.date);
  validateCertifications(certifications);
  const credits = normalizeCredits(value.credits);
  validateCredits(credits);
  const { tagInputs, ...persisted } = value;
  const committed = (key: "roles" | "genres" | "skills") => { const pending = tagInputs?.[key]?.trim(); return pending && !value[key].some((item) => item.toLocaleLowerCase() === pending.toLocaleLowerCase()) ? [...value[key], pending] : value[key]; };
  const region = value.region.trim();
  const skills = committed("skills").map((item) => item.trim()).filter(Boolean);
  const chatInput = engineerKakaoChatUrl(value.links, value.contact_url).trim();
  const chatUrl = chatInput ? safeKakaoChatLink(chatInput) : null;
  if (chatInput && !chatUrl) throw new Error("카카오 오픈채팅 링크를 확인해 주세요. https://open.kakao.com/o/... 형식의 주소를 입력해 주세요.");
  const contact = safeKakaoChatLink(value.contact_url) ? "" : normalizeContactInput(value.contact_url);
  const links = withEngineerKakaoChat(value.links, chatUrl ?? "").filter((item) => item.url.trim()).map((item) => ({ ...item, url: normalizeContactInput(item.url) }));
  if (contact) links.unshift({ kind: "Contact", label: "연락처", url: contact });
  const uniqueLinks = profileLinks({ links });
  return {
    ...persisted,
    certifications, credits,
    services: (value.services ?? []).map((service) => !requirePrices && service.amount === null && service.priceType !== 'quote'
      ? {...service, priceType: 'quote' as const} : service), career_history: value.career_history ?? [],
    roles: committed("roles"),
    genres: committed("genres"),
    region,
    activity_areas: activityAreas(region),
    skills,
    specialties: skills,
    links: uniqueLinks,
    ...legacyLinkUrls(uniqueLinks),
  };
}

function Text({ label, value, onChange, type = "text", placeholder, required = false }: { label: string; value: string; onChange: (value: string) => void; type?: string; placeholder?: string; required?: boolean }) {
  return <label className="ep-field">{label}<input type={type} autoCapitalize={type === "url" ? "none" : undefined} autoCorrect={type === "url" ? "off" : undefined} required={required} aria-required={required || undefined} value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} /></label>;
}

function Tags({ label, value, onChange, input, setInput, suggestions = [] }: { label: string; value: string[]; onChange: (value: string[]) => void; input: string; setInput: (value: string) => void; suggestions?: string[] }) {
  const add = (raw: string) => {
    const next = raw.trim();
    onChange(next && !value.some((item) => item.toLocaleLowerCase() === next.toLocaleLowerCase()) ? [...value, next] : value);
  };
  return <div className="ep-tags-editor"><label>{label}<input value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === ",") { event.preventDefault(); add(input); } }} onBlur={() => { if (input.trim()) add(input); }} placeholder="입력 후 Enter" /></label><div className="ep-chips">{value.map((item) => <button type="button" key={item} onClick={() => onChange(value.filter((existing) => existing !== item))}>{item} ×</button>)}</div>{input && <div className="ep-suggestions">{suggestions.filter((item) => item.toLowerCase().includes(input.toLowerCase()) && !value.includes(item)).slice(0, 6).map((item) => <button type="button" key={item} onMouseDown={(event) => event.preventDefault()} onClick={() => add(item)}>+ {item}</button>)}</div>}</div>;
}

const suggestions = {
  roles: Object.values(liveServiceCategories),
  genres: ["Rock", "Indie", "Jazz", "Hip-hop", "Electronic", "Pop", "Classical"],
  skills: ["Live Sound", "RF Coordination", "DiGiCo", "Monitor Mixing", "System Engineering", "Dante Networking"],
};

export function EngineerFields({ value, onChange, venues = [], uploadProjectImage }: { uploadProjectImage?: (file: File) => Promise<string>; value: EngineerFieldsValue; onChange: (value: EngineerFieldsValue) => void; venues?: { id: string; name: string }[] }) {
  const kakaoChatUrl = engineerKakaoChatUrl(value.links, value.contact_url);
  const changeKakaoChat = (url: string) => onChange({ ...value,
    contact_url: safeKakaoChatLink(value.contact_url) ? "" : value.contact_url,
    links: withEngineerKakaoChat(value.links, url),
  });
  const tagInputs = value.tagInputs ?? { roles: "", genres: "", skills: "" };
  const tags = (key: "roles" | "genres" | "skills") => ({ input: tagInputs[key], setInput: (input: string) => onChange({ ...value, tagInputs: { ...tagInputs, [key]: input } }), onChange: (items: string[]) => onChange({ ...value, [key]: items, tagInputs: { ...tagInputs, [key]: "" } }) });
  const set = <K extends keyof EngineerFieldsValue>(key: K, item: EngineerFieldsValue[K]) => onChange({ ...value, [key]: item });
  const update = <T,>(key: "equipment" | "credits" | "venue_experiences" | "links" | "certifications", index: number, item: T) => onChange({ ...value, [key]: (value[key] as T[]).map((current, position) => position === index ? item : current) });
  return <div className="ep-unified-fields">
    <section><h2>기본 정보 · 소개</h2><div className="ep-field-grid"><Text label="이름 또는 활동명 *" required value={value.display_name} onChange={(item) => set("display_name", item)} /><Text label="공개 연락처" required={!kakaoChatUrl.trim()} value={safeKakaoChatLink(value.contact_url) ? "" : value.contact_url.replace(/^(tel:|mailto:)/i, "")} placeholder="전화번호 / 이메일" onChange={(item) => set("contact_url", item)} /><Text label="카카오 오픈채팅 링크" type="url" value={kakaoChatUrl} placeholder="https://open.kakao.com/o/..." onChange={changeKakaoChat} /><p className="ef-help ep-wide">공개 연락처 또는 카카오 오픈채팅 링크 중 하나는 필수입니다. 전화번호는 클릭되지 않는 일반 텍스트로 공개됩니다. 오픈채팅 링크를 등록하면 공개 프로필에 ‘카카오톡으로 채팅하기’ 버튼이 표시됩니다. 수정 내용은 관리자 승인 후 공개됩니다.</p><Text label="한 줄 소개 *" value={value.headline} onChange={(item) => set("headline", item)} /><Text label="활동 지역" value={value.region} onChange={(item) => set("region", item)} /><Text label="활동 시작 연도" type="number" value={value.career_start_year?.toString() ?? ""} onChange={(item) => set("career_start_year", item ? Number(item) : null)} /><label className="ep-field ep-wide">상세 소개<textarea rows={5} value={value.bio} onChange={(event) => set("bio", event.target.value)} /></label></div></section>
    <section><h2>역할 · 장르 · 기술</h2><div className="ep-field-grid"><Tags label="가능한 역할 *" value={value.roles} {...tags("roles")} suggestions={suggestions.roles} /><Tags label="주요 장르" value={value.genres} {...tags("genres")} suggestions={suggestions.genres} /><Tags label="Skills" value={value.skills} {...tags("skills")} suggestions={suggestions.skills} /></div></section>
    <EngineerOfferingFields services={value.services ?? []} career={value.career_history ?? []} onServices={(services) => set("services", services)} onCareer={(career) => set("career_history", career)} />
    <section><h2>자격증</h2><div className="ep-rows">{(value.certifications ?? []).map((item, index) => <div className="ep-row" key={index}><button type="button" className="ep-remove" aria-label={`${item.name || "자격증"} 삭제`} onClick={() => set("certifications", value.certifications.filter((_, position) => position !== index))}>삭제</button><Text label="자격증명 *" required value={item.name} onChange={(name) => update("certifications", index, { ...item, name })} /><Text label="발급기관" value={item.issuer} onChange={(issuer) => update("certifications", index, { ...item, issuer })} /><Text label="취득일" type="date" value={item.date} onChange={(date) => update("certifications", index, { ...item, date })} /></div>)}</div><button type="button" className="ep-add" disabled={(value.certifications ?? []).length >= 25} onClick={() => set("certifications", [...(value.certifications ?? []), { name: "", issuer: "", date: "" }])}>+ 자격증 추가</button></section>
    <section><h2>장비 · 콘솔</h2><div className="ep-rows">{value.equipment.map((item, index) => <div className="ep-row" key={index}><button type="button" className="ep-remove" onClick={() => set("equipment", value.equipment.filter((_, position) => position !== index))}>삭제</button><Text label="장비명" value={item.name} onChange={(name) => update("equipment", index, { ...item, name })} /><label className="ep-field">분류<select value={gearCategory(item.category)} onChange={(event) => update("equipment", index, { ...item, category: event.target.value })}>{["Console", "Wireless", "DSP", "Recording", "기타", gearCategory(item.category)].filter((category, position, all) => all.indexOf(category) === position).map((category) => <option key={category} value={category}>{category}</option>)}</select></label></div>)}</div><button type="button" className="ep-add" onClick={() => set("equipment", [...value.equipment, { name: "", category: "Console" }])}>+ 장비 추가</button></section>
    <EngineerProjectFields value={value.credits} onChange={(credits) => set("credits", credits)} uploadImage={uploadProjectImage} />
    <section><h2>공연장 경험</h2><div className="ep-rows">{value.venue_experiences.map((item, index) => <div className="ep-row" key={index}><button type="button" className="ep-remove" onClick={() => set("venue_experiences", value.venue_experiences.filter((_, position) => position !== index))}>삭제</button><label className="ep-field">공연장 이름<input list={`engineer-venues-${index}`} value={item.venueName} onChange={(event) => { const venueName = event.target.value; const venue = venues.find((option) => option.name === venueName); update("venue_experiences", index, { ...item, venueName, venueId: venue?.id ?? null }); }} /><datalist id={`engineer-venues-${index}`}>{venues.map((venue) => <option value={venue.name} key={venue.id} />)}</datalist></label>{(["role", "period", "projectName"] as const).map((key) => <Text key={key} label={{ role: "담당 역할", period: "날짜 / 기간", projectName: "공연 / 프로젝트" }[key]} value={item[key]} onChange={(fieldValue) => update("venue_experiences", index, { ...item, [key]: fieldValue })} />)}</div>)}</div><button type="button" className="ep-add" onClick={() => set("venue_experiences", [...value.venue_experiences, { venueId: null, venueName: "", role: "", period: "", projectName: "" }])}>+ 공연장 경험 추가</button></section>
    <section><h2>포트폴리오 · 연락 링크</h2><p className="ef-help">이력서 PDF 주소는 종류를 CV로 선택해 등록하세요. 개인 홈페이지 상단과 소개 영역에 이력서 링크가 표시됩니다.</p><div className="ep-rows">{value.links.map((item, index) => isKakaoChatProfileLink(item) ? null : <div className="ep-row" key={index}><button type="button" className="ep-remove" onClick={() => set("links", value.links.filter((_, position) => position !== index))}>삭제</button><label className="ep-field">종류<select value={item.kind} onChange={(event) => update("links", index, { ...item, kind: event.target.value })}>{["Contact", "Phone", "Email", "Instagram", "YouTube", "Website", "LinkedIn", "SoundCloud", "Portfolio", "CV", "GitHub", "Other", item.kind].filter((kind, position, all) => all.indexOf(kind) === position).map((kind) => <option key={kind} value={kind}>{kind}</option>)}</select></label><Text label="표시 이름" value={item.label} onChange={(label) => update("links", index, { ...item, label })} /><Text label="전화번호 · 이메일 · URL" placeholder="010-1234-5678 / name@example.com / https://…" value={item.url} onChange={(url) => update("links", index, { ...item, url })} /></div>)}</div><button type="button" className="ep-add" onClick={() => set("links", [...value.links, { kind: "Website", label: "", url: "" }])}>+ 링크 추가</button></section>
  </div>;
}
