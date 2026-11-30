export type Rehearsal = { id: string; label: string; date: string; start: string; end: string };
export type CrewContact = { id: string; role: string; name: string; contact: string };
export type Performer = { monitorEquipment?: string; id: string; part: string; name: string; brings: string; mic: string; iem: string; wedge: string; p16: string; backline: string; accessories: string; power: string; mtr: string; request?: string; note?: string; monitor?: string };
export type RiderMaterial = { id: string; kind: string; url: string; status: string };

export type RiderPreproduction = {
  productionName: string;
  order: string;
  artist: string;
  song: string;
  setupNote: string;
  showStart: string;
  showEnd: string;
  rehearsals: Rehearsal[];
  contacts: CrewContact[];
  performers: Performer[];
  materials: RiderMaterial[];
};

export const materialKinds = ["셋리스트", "리드싯", "영상", "가사집", "참고 자료"];
export const materialStatuses = ["준비 중", "검토 요청", "확인 완료"];
export const rehearsalTemplate = { label: "", date: "", start: "", end: "" };
export const contactTemplate = { role: "", name: "", contact: "" };
export const performerTemplate = { part: "", name: "", brings: "", mic: "", iem: "", wedge: "", p16: "", backline: "", accessories: "", power: "", mtr: "", request: "", note: "", monitor: "" };
export const monitorEquipmentLimit = 800;

export function monitorEquipmentName(value: string) {
  return value.replace(/웨지|웻지|웨찌|\bwedges?\b/gi, "모니터 스피커");
}

type MonitorFields = {
  monitorEquipment?: string | null;
  monitor?: string | null;
  wedge?: string | boolean | null;
  iem?: string | boolean | null;
  p16?: string | boolean | null;
};

export function performerMonitorEquipment(person: MonitorFields): string {
  // An explicitly cleared unified field takes precedence over historical equipment.
  if (typeof person.monitorEquipment === "string") return monitorEquipmentName(person.monitorEquipment);

  function device(value: MonitorFields["wedge"], label: string, named: RegExp) {
    if (value === true || value === "true") return label;
    if (typeof value !== "string") return "";
    const detail = monitorEquipmentName(value.trim());
    if (!detail || /^(false|미사용|없음|해당 없음|-)$/i.test(detail)) return "";
    return named.test(detail) ? detail : `${label} ${detail}`;
  }

  const devices = [
    device(person.wedge, "모니터 스피커", /모니터\s*스피커/i),
    device(person.iem, "인이어", /인이어|IEM/i),
    device(person.p16, "P16", /P-?16/i),
  ].filter(Boolean);
  // Some older documents named the device only in the free-form mix notes.
  const oldName = monitorEquipmentName(person.monitor?.trim() ?? "");
  if (/^(?:모니터 스피커|(?:유선|무선)?\s*인이어|IEM|P-?16)(?:\s+(?:[A-Z]\d*|\d+(?:대|개)?))?$/i.test(oldName)
    && !devices.some(item => item.includes(oldName))) devices.push(oldName);
  return [...new Set(devices)].join(" / ");
}
export const materialTemplate = { kind: "", url: "", status: "준비 중" };
const headerTemplate = { productionName: "", order: "", artist: "", song: "", setupNote: "", showStart: "", showEnd: "" };
export const preproductionLimits = { rehearsals: 12, contacts: 12, performers: 24, materials: 16 };

export function emptyPreproduction(): RiderPreproduction {
  return { ...headerTemplate, rehearsals: [], contacts: [], performers: [], materials: [] };
}

export function materialHref(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function fields<T extends Record<string, string>>(schema: T, value: Record<string, unknown>): T {
  const result = { ...schema };
  for (const key of Object.keys(schema) as (keyof T)[]) {
    const candidate = value[key as string];
    let field = candidate;
    if (field === undefined && ["request", "note", "monitor", "iem", "wedge", "p16"].includes(String(key))) field = "";
    if (typeof field === "boolean" && ["iem", "wedge", "p16"].includes(String(key))) field = field ? "true" : "";
    const limit = key === "setupNote" ? 1200 : key === "url" ? 512 : key === "order" ? 6 : 200;
    if (typeof field !== "string" || field.length > limit || (key === "id" && !/^[\w-]{1,80}$/.test(field))) {
      throw new Error("Invalid production field");
    }
    result[key] = field as T[typeof key];
  }
  return result;
}

function rows<T extends Record<string, string>>(schema: T, value: unknown, max: number) {
  if (!Array.isArray(value) || value.length > max) throw new Error("Invalid production rows");
  const result = value.map(row => {
    if (!object(row)) throw new Error("Invalid production row");
    return fields({ id: "", ...schema }, row);
  });
  if (new Set(result.map(row => row.id)).size !== result.length) throw new Error("Duplicate production row");
  return result;
}

export function parsePreproduction(value: unknown): RiderPreproduction {
  if (!object(value)) throw new Error("Invalid preproduction");
  const rehearsals = rows(rehearsalTemplate, value.rehearsals, preproductionLimits.rehearsals);
  if (rehearsals.some(row => (row.date && !/^\d{4}-\d{2}-\d{2}$/.test(row.date))
    || [row.start, row.end].some(time => time && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)))) {
    throw new Error("Invalid rehearsal date or time");
  }
  const header = fields(headerTemplate, value);
  if ([header.showStart, header.showEnd].some(time => time && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time))) {
    throw new Error("Invalid show time");
  }
  const materials = rows(materialTemplate, value.materials, preproductionLimits.materials);
  if (materials.some(row => !materialStatuses.includes(row.status))) {
    throw new Error("Invalid material kind or status");
  }
  return {
    ...header,
    rehearsals,
    contacts: rows(contactTemplate, value.contacts, preproductionLimits.contacts),
    performers: rows(performerTemplate, value.performers, preproductionLimits.performers).map((person, index) => {
      const equipment = (value.performers as Record<string, unknown>[])[index].monitorEquipment;
      if (equipment === undefined) return person;
      if (typeof equipment !== "string" || equipment.length > monitorEquipmentLimit) throw new Error("Invalid monitor equipment");
      return { ...person, monitorEquipment: equipment };
    }),
    materials,
  };
}
