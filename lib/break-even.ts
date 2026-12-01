import type { Venue } from "./venues";

export const breakEvenDays = {
  weekday: "평일 참고가",
  friday: "금요일",
  saturday: "토요일",
  sunday: "일요일",
} as const;
export type BreakEvenDay = keyof typeof breakEvenDays;
export type BreakEvenVenue = Pick<Venue, "slug" | "name" | "capacity" | "seatedCapacity" | "standingCapacity" | "prices">;

export const breakEvenFields = {
  venueCost: { label: "대관료 총액", unit: "원", max: 100_000_000, fallback: "" },
  audioCost: { label: "음향·조명 인건비", unit: "원", max: 100_000_000, fallback: "0" },
  equipmentCost: { label: "장비 대여비", unit: "원", max: 100_000_000, fallback: "0" },
  otherCost: { label: "기타 고정비", unit: "원", max: 100_000_000, fallback: "0" },
  ticketPrice: { label: "티켓 1장 가격", unit: "원", max: 100_000_000, fallback: "20000" },
  perAttendeeCost: { label: "유료 관객 1명당 비용", unit: "원", max: 100_000_000, fallback: "0" },
  feePercent: { label: "티켓 판매 수수료율", unit: "%", max: 100, fallback: "0" },
  attendance: { label: "예상 판매량", unit: "장", max: 100_000, fallback: "50" },
  capacity: { label: "최대 판매 수량", unit: "장", max: 100_000, fallback: "" },
  teams: { label: "비용 분담 팀 수", unit: "팀", max: 1_000, fallback: "1" },
} as const;
export type BreakEvenField = keyof typeof breakEvenFields;
export type BreakEvenInputs = Record<BreakEvenField, string>;
export const breakEvenCostGroups = ["audioCost", "equipmentCost"] as const;
export type BreakEvenCostGroup = (typeof breakEvenCostGroups)[number];
export type BreakEvenCostItem = { id: string; name: string; amount: string };
export const breakEvenCostItemLimit = 12;
export const breakEvenCostNameLimit = 40;
type BreakEvenScalarField = Exclude<BreakEvenField, BreakEvenCostGroup>;
export type BreakEvenState = {
  venue: string;
  day: BreakEvenDay;
  inputs: Pick<BreakEvenInputs, BreakEvenScalarField>;
  costItems: Record<BreakEvenCostGroup, BreakEvenCostItem[]>;
};

export function readBreakEvenNumber(key: BreakEvenField, value: string): number | null {
  const text = value.trim();
  const pattern = key === "feePercent" ? /^\d+(?:\.\d{1,2})?$/ : /^\d+$/;
  if (!pattern.test(text)) return null;
  const number = Number(text);
  const minimum = key === "teams" ? 1 : 0;
  return Number.isFinite(number) && number >= minimum && number <= breakEvenFields[key].max ? number : null;
}

/** An hourly starting rate cannot be treated as the cost of the whole event. */
export function breakEvenVenueCost(venue: BreakEvenVenue | undefined, day: BreakEvenDay): number | null {
  if (!venue) return null;
  const prices = venue.prices;
  const text = day === "weekday" || day === "friday" ? prices.weekday : prices.weekend;
  if (/(시간당|시간\s*기준|\/\s*(?:시간|h\b)|per\s+hour)/i.test(text ?? "")) return null;
  const price = day === "weekday" ? prices.weekdayMin : prices[`${day}Min`];
  if (price == null || !Number.isFinite(price) || price < 0) return null;
  return Math.round(price * (prices.taxIncluded === false ? 1.1 : 1));
}

function parseCostItems(params: URLSearchParams, group: BreakEvenCostGroup): BreakEvenCostItem[] {
  const encoded = params.get(`${group}Items`);
  if (encoded && encoded.length <= 2048) {
    try {
      const items: unknown = JSON.parse(encoded);
      if (Array.isArray(items)) return items.slice(0, breakEvenCostItemLimit).flatMap((item, index) =>
        Array.isArray(item) && typeof item[0] === "string" && typeof item[1] === "string"
          ? [{ id: String(index), name: item[0].slice(0, breakEvenCostNameLimit), amount: item[1].trim().slice(0, 16) }]
          : [],
      );
    } catch { /* Fall back to the original single-amount parameter. */ }
  }
  const amount = params.get(group)?.trim();
  return amount && amount !== "0" ? [{ id: "0", name: "", amount: amount.slice(0, 16) }] : [];
}

export function breakEvenCostTotal(group: BreakEvenCostGroup, items: BreakEvenCostItem[]): number | null {
  let total = 0;
  for (const item of items) {
    if (!item.amount.trim()) continue;
    const amount = readBreakEvenNumber(group, item.amount);
    if (amount === null) return null;
    total += amount;
  }
  return total;
}

export function parseBreakEvenState(params: URLSearchParams, venues: BreakEvenVenue[]): BreakEvenState {
  const requestedDay = params.get("day") ?? "";
  const day: BreakEvenDay = Object.hasOwn(breakEvenDays, requestedDay) ? requestedDay as BreakEvenDay : "saturday";
  const venue = venues.find((item) => item.slug === params.get("venue"));
  const startingCost = breakEvenVenueCost(venue, day);
  const inputs = Object.fromEntries(Object.entries(breakEvenFields).filter(([key]) => key !== "audioCost" && key !== "equipmentCost").map(([key, field]) => {
    const value = params.get(key);
    const fallback = key === "venueCost" && startingCost !== null ? String(startingCost) : field.fallback;
    return [key, value === null ? fallback : readBreakEvenNumber(key as BreakEvenField, value) === null ? "" : value.trim()];
  })) as BreakEvenState["inputs"];
  return {
    venue: venue?.slug ?? "",
    day,
    inputs,
    costItems: { audioCost: parseCostItems(params, "audioCost"), equipmentCost: parseCostItems(params, "equipmentCost") },
  };
}

export function breakEvenSharePath(state: BreakEvenState): string {
  const params = new URLSearchParams({ day: state.day });
  if (state.venue) params.set("venue", state.venue);
  for (const [key, value] of Object.entries(state.inputs)) params.set(key, value);
  for (const group of breakEvenCostGroups) {
    const items = state.costItems[group].filter(({ name, amount }) => name || amount);
    if (items.length) params.set(`${group}Items`, JSON.stringify(items.map(({ name, amount }) => [name, amount])));
  }
  return `/tools/break-even?${params.toString()}`;
}

export function calculateBreakEven(inputs: BreakEvenState["inputs"] & Partial<Pick<BreakEvenInputs, BreakEvenCostGroup>>, costItems?: BreakEvenState["costItems"]) {
  const values = Object.fromEntries(Object.entries(inputs).map(([key, value]) => [key, readBreakEvenNumber(key as BreakEvenField, value)])) as Record<BreakEvenField, number | null>;
  for (const group of breakEvenCostGroups) {
    values[group] = costItems ? breakEvenCostTotal(group, costItems[group]) : readBreakEvenNumber(group, inputs[group] ?? "0");
  }
  const costTotals = { audioCost: values.audioCost, equipmentCost: values.equipmentCost };
  const invalid = (Object.keys(breakEvenFields) as BreakEvenField[]).filter((key) => values[key] === null && !(key === "capacity" && !inputs.capacity.trim()));
  if (invalid.length) return { invalid, costTotals, result: null };
  const numbers = values as Record<BreakEvenField, number>;
  const fixedCost = numbers.venueCost + numbers.audioCost + numbers.equipmentCost + numbers.otherCost;
  const feeBasisPoints = Math.round(numbers.feePercent * 100);
  const contributionUnits = numbers.ticketPrice * (10_000 - feeBasisPoints) - numbers.perAttendeeCost * 10_000;
  // Rounding the total fee up at half a won rounds net receipts down at that tie.
  // Covering F won therefore requires unrounded receipts strictly above F - 0.5.
  const breakEvenAttendance = fixedCost === 0 ? 0 : contributionUnits > 0
    ? Math.floor((fixedCost * 10_000 - 5_000) / contributionUnits) + 1
    : null;
  const attendanceCounts = [...new Set([30, 50, 100, numbers.attendance])].sort((a, b) => a - b);
  const scenario = (attendance: number) => {
    const revenue = attendance * numbers.ticketPrice;
    // Split whole and fractional units to keep all intermediates exact for
    // large allowed revenues. Round the charge once before computing profit.
    const sellingFee = Math.floor(revenue / 10_000) * feeBasisPoints +
      Math.round((revenue % 10_000) * feeBasisPoints / 10_000);
    const variableCost = attendance * numbers.perAttendeeCost;
    const profit = revenue - sellingFee - variableCost - fixedCost;
    return { attendance, revenue, sellingFee, variableCost, profit, exceedsCapacity: values.capacity !== null && attendance > values.capacity };
  };
  return {
    invalid,
    costTotals,
    result: {
      fixedCost, contributionPerTicket: contributionUnits / 10_000, breakEvenAttendance,
      exceedsCapacity: breakEvenAttendance !== null && values.capacity !== null && breakEvenAttendance > values.capacity,
      selected: scenario(numbers.attendance), scenarios: attendanceCounts.map(scenario),
      fixedCostPerTeam: Math.ceil(fixedCost / numbers.teams),
      deficitPerTeam: Math.ceil(Math.max(0, -scenario(numbers.attendance).profit) / numbers.teams),
    },
  };
}
