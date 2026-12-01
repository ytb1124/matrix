import assert from "node:assert/strict";
import { test } from "node:test";
import { breakEvenSharePath, breakEvenVenueCost, calculateBreakEven, parseBreakEvenState, readBreakEvenNumber } from "../lib/break-even.ts";

const venue = {
  slug: "test-hall", name: "테스트홀", capacity: 100,
  prices: { weekdayMin: 200000, fridayMin: 300000, saturdayMin: 500000, sundayMin: null, weekday: "평일 20만원", weekend: "토요일 50만원", taxIncluded: false },
};
const inputs = (overrides = {}) => ({ ...parseBreakEvenState(new URLSearchParams("venue=test-hall"), [venue]).inputs, ...overrides });

test("venue rates retain unknown days, apply disclosed VAT and reject hourly quotes", () => {
  assert.equal(breakEvenVenueCost(venue, "saturday"), 550000);
  assert.equal(breakEvenVenueCost(venue, "friday"), 330000);
  assert.equal(breakEvenVenueCost(venue, "sunday"), null);
  assert.equal(breakEvenVenueCost({ ...venue, prices: { ...venue.prices, weekday: "시간당 20만원" } }, "weekday"), null);
  assert.equal(breakEvenVenueCost({ ...venue, prices: { ...venue.prices, taxIncluded: true } }, "saturday"), 500000);
  assert.equal(breakEvenVenueCost(undefined, "saturday"), null);
});

test("break-even rounds tickets upward and includes ticket fees and per-attendee cost", () => {
  const { result } = calculateBreakEven(inputs({ venueCost: "200000", audioCost: "100000", ticketPrice: "10000", feePercent: "3", perAttendeeCost: "2000", attendance: "39", capacity: "38", teams: "3" }));
  assert.equal(result.fixedCost, 300000);
  assert.equal(result.contributionPerTicket, 7700);
  assert.equal(result.breakEvenAttendance, 39);
  assert.equal(result.selected.profit, 300);
  assert.equal(result.exceedsCapacity, true);
  assert.equal(result.selected.exceedsCapacity, true);
  assert.equal(result.fixedCostPerTeam, 100000);
  assert.equal(result.deficitPerTeam, 0);
  assert.deepEqual(result.scenarios.map((item) => item.attendance), [30, 39, 50, 100]);
  assert.equal(calculateBreakEven(inputs({ venueCost: "16000", ticketPrice: "100", feePercent: "36" })).result.breakEvenAttendance, 250);
  const halfWonFee = calculateBreakEven(inputs({ venueCost: "1401", ticketPrice: "1501", feePercent: "50", attendance: "1" })).result;
  assert.equal(halfWonFee.selected.sellingFee, 751);
  assert.equal(halfWonFee.selected.profit, -651);
});

test("zero or negative contribution has no finite break-even for positive fixed cost", () => {
  for (const data of [{ ticketPrice: "0" }, { feePercent: "100" }, { ticketPrice: "100", perAttendeeCost: "200" }]) {
    assert.equal(calculateBreakEven(inputs(data)).result.breakEvenAttendance, null);
  }
  assert.equal(calculateBreakEven(inputs({ venueCost: "0", ticketPrice: "0" })).result.breakEvenAttendance, 0);
  const split = calculateBreakEven(inputs({ venueCost: "100", ticketPrice: "0", teams: "3" })).result;
  assert.equal(split.deficitPerTeam, 34);
});

test("missing rent is incomplete and optional unknown capacity never limits scenarios", () => {
  const empty = parseBreakEvenState(new URLSearchParams(), []).inputs;
  assert.equal(calculateBreakEven(empty).result, null);
  assert.deepEqual(calculateBreakEven(empty).invalid, ["venueCost"]);
  assert.equal(calculateBreakEven(inputs()).result.exceedsCapacity, false);
  assert.equal(calculateBreakEven(inputs({ capacity: "0" })).result.exceedsCapacity, true);
});

test("query parser validates bounds and share URLs preserve edited prices and unknown rent", () => {
  for (const value of ["-1", "Infinity", "1e7", "NaN", "100000001", "1.2"]) assert.equal(readBreakEvenNumber("venueCost", value), null);
  assert.equal(readBreakEvenNumber("feePercent", "100.01"), null);
  assert.equal(readBreakEvenNumber("feePercent", "2.75"), 2.75);
  assert.equal(readBreakEvenNumber("teams", "0"), null);
  const invalid = parseBreakEvenState(new URLSearchParams("venue=missing&day=__proto__&ticketPrice=-1"), [venue]);
  assert.equal(invalid.venue, "");
  assert.equal(invalid.day, "saturday");
  assert.equal(invalid.inputs.ticketPrice, "");
  const state = parseBreakEvenState(new URLSearchParams("venue=test-hall&day=friday&venueCost=987654&feePercent=2.75&capacity=120"), [venue]);
  assert.deepEqual(parseBreakEvenState(new URL(breakEvenSharePath(state), "https://matrix.test").searchParams, [venue]), state);
  const unknown = { ...state, inputs: { ...state.inputs, venueCost: "" } };
  assert.equal(parseBreakEvenState(new URL(breakEvenSharePath(unknown), "https://matrix.test").searchParams, [venue]).inputs.venueCost, "");
});

test("itemized costs are added, shared with their names, and validated separately", () => {
  const params = new URLSearchParams({
    venueCost: "100000",
    audioCostItems: JSON.stringify([["음향 & FOH", "200000"], ["조명", "150000"], ["미정", ""]]),
    equipmentCostItems: JSON.stringify([["무선 마이크 / 2대", "50000"]]),
  });
  const state = parseBreakEvenState(params, []);
  const calculation = calculateBreakEven(state.inputs, state.costItems);
  assert.deepEqual(calculation.costTotals, { audioCost: 350000, equipmentCost: 50000 });
  assert.equal(calculation.result.fixedCost, 500000);
  assert.equal(calculation.result.breakEvenAttendance, 25);
  const shared = new URL(breakEvenSharePath(state), "https://matrix.test");
  assert.deepEqual(parseBreakEvenState(shared.searchParams, []), state);
  state.costItems.equipmentCost[0].amount = "-1";
  assert.deepEqual(calculateBreakEven(state.inputs, state.costItems).invalid, ["equipmentCost"]);
});

test("existing calculator links reopen with their original amounts and ticket price", () => {
  const state = parseBreakEvenState(new URLSearchParams("venueCost=100000&audioCost=250000&equipmentCost=30000&ticketPrice=12345"), []);
  assert.equal(state.costItems.audioCost[0].amount, "250000");
  assert.equal(state.costItems.equipmentCost[0].amount, "30000");
  assert.equal(state.inputs.ticketPrice, "12345");
  assert.equal(calculateBreakEven(state.inputs, state.costItems).result.fixedCost, 380000);
});

test("minimum ticket count agrees with the first nonnegative rounded settlement", () => {
  for (const [fixed, ticket, fee, variable, expected] of [
    [29011, 30001, 3.3, 0, 1], // 990.033 won fee rounds down
    [1, 1, 50, 0, 2],           // a fee of exactly half a won rounds up
    [10, 1, 99.99, 0, 95001],   // rounding can move the threshold by many seats
  ]) {
    const model = inputs({ venueCost: String(fixed), ticketPrice: String(ticket), feePercent: String(fee), perAttendeeCost: String(variable) });
    const { result } = calculateBreakEven(model);
    assert.equal(result.breakEvenAttendance, expected);
    assert.ok(calculateBreakEven({ ...model, attendance: String(expected) }).result.selected.profit >= 0);
    assert.ok(calculateBreakEven({ ...model, attendance: String(expected - 1) }).result.selected.profit < 0);
  }
});
