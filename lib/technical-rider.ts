import { parsePreproduction, type RiderPreproduction } from "./rider-preproduction.ts";
export type { RiderPreproduction } from "./rider-preproduction.ts";
import type { Venue } from "./venues";

export type RiderVenue = Pick<Venue, "slug" | "name" | "audio" | "backline" | "stageSize" | "updatedAt">;
export type RiderInput = { source: string; connection: string; position: string; monitor: string; note: string; id?: string; stageGroup?: string; stageLabel?: string; x?: number; y?: number };
export type StageItem = { id: string; label: string; kind: "monitor" | "backline" | "other"; x: number; y: number };
export type RiderDocument = { version: 1; title: string; date: string; venue: string; notes: string; inputs: RiderInput[]; stageItems?: StageItem[]; preproduction?: RiderPreproduction };
export const stagePositions = ["뒤 왼쪽", "뒤 중앙", "뒤 오른쪽", "중앙 왼쪽", "중앙", "중앙 오른쪽", "앞 왼쪽", "앞 중앙", "앞 오른쪽"];
export const riderParts = ["보컬", "기타", "베이스", "드럼", "건반"] as const;
export type RiderPart = typeof riderParts[number];
export const MAX_RIDER_CHANNELS = 64;
export const MAX_STAGE_ITEMS = 32;

/** Editable starting points: each row is an input channel, including stereo pairs. */
export function inputsForPart(part: RiderPart): RiderInput[] {
  const sources: Record<RiderPart, string[]> = {
    보컬: ["보컬"], 기타: ["기타 앰프"], 베이스: ["베이스"],
    드럼: ["Kick", "Snare", "Hi-hat", "Tom 1", "Tom 2", "Floor Tom", "Overhead L", "Overhead R"],
    건반: ["건반 L", "건반 R"],
  };
  return sources[part].map(source => ({ source, connection: part === "건반" || part === "베이스" ? "DI" : "마이크", position: "", monitor: "", note: "" }));
}

export function emptyRider(venue = ""): RiderDocument {
  return { version: 1, title: "", date: "", venue, notes: "", inputs: [] };
}

export function appendRiderInputs(document: RiderDocument, inputs: RiderInput[]): RiderDocument | null {
  if (document.inputs.length + inputs.length > MAX_RIDER_CHANNELS) return null;
  return { ...document, inputs: [...document.inputs, ...inputs] };
}

export function riderRequirements(inputs: RiderInput[]) {
  let microphones = 0;
  let di = 0;
  for (const input of inputs) {
    const connection = input.connection.trim().toLocaleLowerCase();
    if (["마이크", "mic", "microphone"].includes(connection)) microphones += 1;
    else if (connection === "di") di += 1;
  }
  return { microphones, di, other: inputs.length - microphones - di };
}

/** Validate a stored rider before rendering or merging it. */
export function parseRider(value: string): RiderDocument | null {
  if (value.length > 100000) return null;
  try {
    const data = JSON.parse(value);
    const text = (value: unknown, limit: number) => typeof value === "string" && value.length <= limit;
    if (!data || data.version !== 1 || !text(data.title, 120) || !text(data.date, 10) || !text(data.venue, 200) || !text(data.notes, 3000) || !Array.isArray(data.inputs) || data.inputs.length > MAX_RIDER_CHANNELS) return null;
    if (data.date && !/^\d{4}-\d{2}-\d{2}$/.test(data.date)) return null;
    if (data.date && new Date(`${data.date}T00:00:00Z`).toISOString().slice(0, 10) !== data.date) return null;
    if (!data.inputs.every((row: RiderInput) => row && text(row.source, 120) && text(row.connection, 80) && (row.position === "" || stagePositions.includes(row.position)) && text(row.monitor, 120) && text(row.note, 300))) return null;
    const coordinate = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 100;
    const identity = (value: unknown) => typeof value === "string" && /^[\w-]{1,80}$/.test(value);
    if (!data.inputs.every((row: RiderInput) => (row.id === undefined || identity(row.id))
      && (row.stageGroup === undefined || identity(row.stageGroup))
      && (row.stageLabel === undefined || text(row.stageLabel, 120))
      && (row.x === undefined && row.y === undefined || coordinate(row.x) && coordinate(row.y)))) return null;
    const ids = data.inputs.flatMap((row: RiderInput) => row.id ? [row.id] : []);
    if (new Set(ids).size !== ids.length) return null;
    const items: StageItem[] | undefined = data.stageItems;
    if (items !== undefined && (!Array.isArray(items) || items.length > MAX_STAGE_ITEMS
      || !items.every(item => item && identity(item.id) && text(item.label, 80) && ["monitor", "backline", "other"].includes(item.kind) && coordinate(item.x) && coordinate(item.y))
      || new Set(items.map(item => item.id)).size !== items.length)) return null;
    return {
      version: 1, title: data.title, date: data.date, venue: data.venue, notes: data.notes,
      inputs: data.inputs.map(({ source, connection, position, monitor, note, id, stageGroup, stageLabel, x, y }: RiderInput) => ({
        source, connection, position, monitor, note,
        ...(id === undefined ? {} : { id }),
        ...(stageGroup === undefined ? {} : { stageGroup }),
        ...(stageLabel === undefined ? {} : { stageLabel }),
        ...(x === undefined ? {} : { x, y }),
      })),
      ...(data.preproduction === undefined ? {} : { preproduction: parsePreproduction(data.preproduction) }),
      ...(items === undefined ? {} : { stageItems: items.map(({ id, label, kind, x, y }) => ({ id, label, kind, x, y })) }),
    };
  } catch { return null; }
}
