import assert from "node:assert/strict";
import { test } from "node:test";
import {
  appendRiderInputs, emptyRider, inputsForPart, parseRider,
  riderRequirements,
} from "../lib/technical-rider.ts";

const row = inputsForPart("보컬")[0];

test("standard band inputs keep stereo keyboard channels and explicit connection counts", () => {
  const inputs = ["보컬", "기타", "베이스", "드럼", "건반"].flatMap(inputsForPart);
  assert.equal(inputs.length, 13);
  assert.deepEqual(inputs.slice(-2).map(input => input.source), ["건반 L", "건반 R"]);
  assert.deepEqual(riderRequirements(inputs), { microphones: 10, di: 3, other: 0 });
  assert.deepEqual(riderRequirements([{ ...row, connection: "  DI " }, { ...row, connection: "USB" }]), { microphones: 0, di: 1, other: 1 });
});

test("legacy documents preserve Korean names, punctuation and multiline notes", () => {
  const document = {
    ...emptyRider("홍대 & venue"), title: "밴드 + 공연 #1", date: "2026-11-21",
    notes: "전원 & 셋업\n추가 DI 2ch 요청", inputs: [{ ...row, note: "SM58 / 대체 가능?" }],
  };
  assert.deepEqual(parseRider(JSON.stringify(document)), document);
});

test("64 channel limit is enforced for adding parts and imported documents", () => {
  const document = { ...emptyRider(), inputs: Array.from({ length: 63 }, () => ({ ...row })) };
  const full = appendRiderInputs(document, [row]);
  assert.equal(full.inputs.length, 64);
  assert.equal(document.inputs.length, 63);
  assert.equal(appendRiderInputs(document, inputsForPart("건반")), null);
  assert.equal(appendRiderInputs(full, [row]), null);
  assert.equal(parseRider(JSON.stringify(full)).inputs.length, 64);
  assert.equal(parseRider(JSON.stringify({ ...full, inputs: [...full.inputs, row] })), null);
});

test("parser rejects invalid dates, positions, field types and excessive lengths", () => {
  const document = { ...emptyRider(), inputs: [row] };
  for (const date of ["2026-02-30", "2026-99-01", "not-a-date"]) {
    assert.equal(parseRider(JSON.stringify({ ...document, date })), null);
  }
  assert.ok(parseRider(JSON.stringify({ ...document, date: "2028-02-29" })));
  for (const input of [null, { ...row, position: "outside" }, { ...row, source: 3 }, { ...row, note: "x".repeat(301) }]) {
    assert.equal(parseRider(JSON.stringify({ ...document, inputs: [input] })), null);
  }
  assert.equal(parseRider(JSON.stringify({ ...document, notes: "x".repeat(3001) })), null);
  assert.equal(parseRider("x".repeat(100001)), null);
});

test("stage geometry, channel groups and independent monitor objects survive document parsing", () => {
  const document = {
    ...emptyRider("club-ff"),
    inputs: [
      { ...row, id: "ch-1", stageGroup: "drums", stageLabel: "드럼", x: 43, y: 20 },
      { ...row, id: "ch-2", stageGroup: "drums", stageLabel: "드럼", x: 43, y: 20 },
    ],
    stageItems: [{ id: "wedge-1", label: "보컬 모니터", kind: "monitor", x: 50, y: 90 }],
  };
  assert.deepEqual(parseRider(JSON.stringify(document)), document);
  const invalidInput = { ...document, inputs: [{ ...document.inputs[0], x: 105 }] };
  assert.equal(parseRider(JSON.stringify(invalidInput)), null);
  const duplicateChannels = { ...document, inputs: [document.inputs[0], document.inputs[0]] };
  assert.equal(parseRider(JSON.stringify(duplicateChannels)), null);
  const duplicateGear = { ...document, stageItems: [document.stageItems[0], document.stageItems[0]] };
  assert.equal(parseRider(JSON.stringify(duplicateGear)), null);
});

test("preproduction fields round-trip without stripping team equipment and references", async () => {
  const { emptyPreproduction, performerTemplate, materialHref } = await import("../lib/rider-preproduction.ts");
  const preproduction = {
    ...emptyPreproduction(), productionName: "화요공연", order: "2", artist: "테스트 팀",
    song: "첫 곡", showStart: "19:30", showEnd: "20:00",
    rehearsals: [{ id: "r1", label: "검사", date: "2026-11-21", start: "17:00", end: "17:15" }],
    contacts: [{ id: "c1", role: "FOH", name: "담당자", contact: "" }],
    performers: [{ ...performerTemplate, id: "p1", part: "건반", request: "DI 2대", note: "반입 먼저", monitor: "인이어", mic: "DI 2개", p16: "1대", power: "멀티탭 1개" }],
    materials: [{ id: "m1", kind: "사운드체크 큐카드", status: "검토 요청", url: "https://example.test/score" }],
  };
  const document = { ...emptyRider(), preproduction };
  assert.deepEqual(parseRider(JSON.stringify(document))?.preproduction, preproduction);
  const legacyPerformer = { ...preproduction.performers[0] };
  for (const key of ["request", "note", "monitor"]) delete legacyPerformer[key];
  const legacy = { ...document, preproduction: { ...preproduction, performers: [legacyPerformer] } };
  assert.deepEqual(parseRider(JSON.stringify(legacy))?.preproduction.performers[0],
    { ...legacyPerformer, request: "", note: "", monitor: "" });
  assert.equal(parseRider(JSON.stringify({ ...document, preproduction: { ...preproduction, showStart: "25:05" } })), null);
  assert.equal(materialHref("javascript:alert(1)"), null);
  assert.equal(materialHref("https://user:pass@example.test"), null);
});

test("performer monitor equipment combines legacy devices, omits mix notes and respects a cleared field", async () => {
  const { performerMonitorEquipment: equipment, emptyPreproduction, performerTemplate } = await import("../lib/rider-preproduction.ts");
  const person = { ...performerTemplate, id: "one", monitor: "본인 보컬 우선", wedge: "M1 · 앞 중앙", iem: "무선 인이어", p16: "1대" };
  assert.equal(equipment(person), "모니터 스피커 M1 · 앞 중앙 / 무선 인이어 / P16 1대");
  assert.equal(equipment({ monitor: "보컬 우선" }), "");
  assert.equal(equipment({ monitor: "웻지 M1" }), "모니터 스피커 M1");
  const booleanDevice = { ...person, iem: true, wedge: false, p16: false };
  const oldDocument = { ...emptyRider(), preproduction: { ...emptyPreproduction(), performers: [booleanDevice] } };
  assert.equal(equipment(parseRider(JSON.stringify(oldDocument)).preproduction.performers[0]), "인이어");
  for (const monitorEquipment of ["P16", ""]) {
    const rider = { ...emptyRider(), preproduction: { ...emptyPreproduction(), performers: [{ ...person, monitorEquipment }] } };
    const saved = parseRider(JSON.stringify(rider)).preproduction.performers[0];
    assert.equal(equipment(saved), monitorEquipment);
    assert.equal(saved.monitor, person.monitor);
  }
});
