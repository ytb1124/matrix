import { emptyPreproduction, preproductionLimits } from "./rider-preproduction.ts";
import { MAX_RIDER_CHANNELS, MAX_STAGE_ITEMS, type RiderDocument } from "./technical-rider.ts";

type Row = { id?: string };
const fieldLabels: Record<string, string> = {
  title: "공연 · 팀 이름", venue: "공연장", notes: "추가 요청 사항",
  source: "소스", connection: "연결", monitor: "모니터 · 믹스", note: "마이크 · 비고",
  productionName: "공연명", order: "공연 순서", artist: "아티스트", song: "곡명", setupNote: "셋업 메모",
  showStart: "공연 시작", showEnd: "공연 종료", date: "날짜", start: "시작", end: "종료", role: "역할", name: "이름", contact: "연락처",
  part: "파트", brings: "지참", mic: "마이크 · DI", iem: "IEM", wedge: "웨지", p16: "P16",
  backline: "백라인", accessories: "부속", power: "전원", mtr: "MTR", url: "자료 주소", status: "상태",
  label: "이름", kind: "장비 종류", stageLabel: "무대 표식 이름", stageGroup: "무대 그룹",
};
const performerLabels: Record<string, string> = { monitorEquipment: "모니터 장비", request: "공연장 요청", monitor: "모니터 요청", note: "특이사항" };
const gearLabels: Record<string, string> = { monitor: "모니터", backline: "백라인", other: "기타 장비" };

type MergeSide = "local" | "remote";
export function riderValuesEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  const left = a as Record<string, unknown>, right = b as Record<string, unknown>;
  const keys = Object.keys(left).filter(key => left[key] !== undefined);
  return keys.length === Object.keys(right).filter(key => right[key] !== undefined).length
    && keys.every(key => Object.hasOwn(right, key) && riderValuesEqual(left[key], right[key]));
}

/** Edits to disjoint rows or fields survive even when requests race. */
export function mergeRider(base: RiderDocument, local: RiderDocument, remote: RiderDocument, preference: MergeSide = "remote") {
  const details: { label: string; local: string; remote: string }[] = [];
  const describe = (value: unknown, key = "") => (key === "kind" && typeof value === "string" ? gearLabels[value] : value) || "미입력";
  function field<T>(before: T, mine: T, theirs: T, label: string, display: (value: T) => unknown = describe): T {
    if (riderValuesEqual(before, mine)) return theirs;
    if (riderValuesEqual(before, theirs) || riderValuesEqual(mine, theirs)) return mine;
    details.push({ label, local: String(display(mine)), remote: String(display(theirs)) });
    return preference === "local" ? mine : theirs;
  }

  function record<T extends object>(before: T, mine: T, theirs: T, prefix = "", labels = fieldLabels) {
    const result = { ...theirs };
    const keys = new Set([...Object.keys(before), ...Object.keys(mine), ...Object.keys(theirs)] as (keyof T)[]);
    const placementKeys = (["position", "x", "y"] as (keyof T)[]).filter(key => keys.has(key));
    const placement = field(
      placementKeys.map(key => before[key]),
      placementKeys.map(key => mine[key]),
      placementKeys.map(key => theirs[key]),
      `${prefix}무대 위치`,
      values => placementKeys.map((key, index) => {
        const value = values[index];
        if (value === undefined) return "";
        return key === "x" ? `왼쪽에서 ${value}%` : key === "y" ? `뒤에서 ${value}%` : String(value);
      }).filter(Boolean).join(" · ") || "미정",
    );
    for (const [index, key] of placementKeys.entries()) {
      if (placement[index] === undefined) delete result[key];
      else result[key] = placement[index];
      keys.delete(key);
    }
    for (const key of keys) {
      const value = field(before[key], mine[key], theirs[key], prefix + (labels[String(key)] ?? fieldLabels[String(key)] ?? "항목"), value => describe(value, String(key)));
      if (value === undefined) delete result[key];
      else result[key] = value;
    }
    return result;
  }

  function rows<T extends Row>(before: T[], mine: T[], theirs: T[], limit: number, type: string): T[] {
    const indexed = (items: T[]) => new Map(items.map((item, index) => [item.id || `legacy-${index}`, item]));
    const origin = indexed(before), current = indexed(mine), incoming = indexed(theirs);
    const result: T[] = [];
    for (const key of new Set([...incoming.keys(), ...current.keys()])) {
      const a = origin.get(key), b = current.get(key), c = incoming.get(key);
      const itemName = (value: T | undefined) => {
        if (!value) return "삭제됨";
        const row = value as Record<string, unknown>;
        return [row.source ?? row.part ?? row.role ?? row.label ?? row.kind, row.name, row.connection, row.position, row.monitor, row.note,
          row.kind && gearLabels[String(row.kind)], row.date, row.start, row.end, row.contact, row.brings, row.request, row.mic,
          row.monitorEquipment, row.iem, row.wedge, row.p16, row.backline, row.accessories, row.power, row.mtr, row.url, row.status,
          row.x !== undefined && row.y !== undefined && `왼쪽에서 ${row.x}% · 뒤에서 ${row.y}%`]
          .filter(Boolean).join(" · ") || "이름 없음";
      };
      const index = [...origin.keys()].indexOf(key) + 1;
      const identity = (a ?? b ?? c) as { part?: string; name?: string } | undefined;
      const name = type === "연주자"
        ? [identity?.part, identity?.name].filter(Boolean).join(" · ") || "이름 없음"
        : itemName(a ?? b ?? c).split(" · ")[0];
      const label = `${type}${index ? ` ${index}` : ""} (${name})`;
      const item = a && b && c ? record(a, b, c, `${label} / `, type === "연주자" ? performerLabels : fieldLabels) : field(a, b, c, label, itemName);
      if (item) result.push(item);
    }
    if (result.length > limit) {
      details.push({ label: `${type} 개수 제한 (최대 ${limit}개)`, local: `${mine.length}개 사용`, remote: `${theirs.length}개 사용` });
      return preference === "local" ? mine : theirs;
    }
    return result;
  }

  function mergePreproduction() {
    if (!base.preproduction && !local.preproduction && !remote.preproduction) return undefined;
    const empty = emptyPreproduction();
    const { rehearsals: oldRehearsals, contacts: oldContacts, performers: oldPerformers, materials: oldMaterials, ...old } = base.preproduction ?? empty;
    const { rehearsals: myRehearsals, contacts: myContacts, performers: myPerformers, materials: myMaterials, ...mine } = local.preproduction ?? empty;
    const { rehearsals: theirRehearsals, contacts: theirContacts, performers: theirPerformers, materials: theirMaterials, ...theirs } = remote.preproduction ?? empty;
    return {
      ...record(old, mine, theirs),
      rehearsals: rows(oldRehearsals, myRehearsals, theirRehearsals, preproductionLimits.rehearsals, "리허설"),
      contacts: rows(oldContacts, myContacts, theirContacts, preproductionLimits.contacts, "담당자"),
      performers: rows(oldPerformers, myPerformers, theirPerformers, preproductionLimits.performers, "연주자"),
      materials: rows(oldMaterials, myMaterials, theirMaterials, preproductionLimits.materials, "공연 자료"),
    };
  }

  const { inputs: before, stageItems: oldItems, preproduction: oldPrep, ...oldFields } = base;
  const { inputs: mine, stageItems: myItems, preproduction: myPrep, ...myFields } = local;
  const { inputs: theirs, stageItems: theirItems, preproduction: theirPrep, ...theirFields } = remote;
  const document = {
    ...record(oldFields, myFields, theirFields),
    inputs: rows(before, mine, theirs, MAX_RIDER_CHANNELS, "채널"),
    ...(oldPrep || myPrep || theirPrep ? { preproduction: mergePreproduction() } : {}),
    ...(oldItems || myItems || theirItems ? { stageItems: rows(oldItems ?? [], myItems ?? [], theirItems ?? [], MAX_STAGE_ITEMS, "무대 표식") } : {}),
  };
  return { document, conflicts: details.length, details };
}
