import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyRider, inputsForPart } from "../lib/technical-rider.ts";
import { emptyPreproduction } from "../lib/rider-preproduction.ts";
import { mergeRider } from "../lib/rider-merge.ts";

const input = { ...inputsForPart("보컬")[0], id: "row" };
const base = { ...emptyRider(), inputs: [input] };

test("parallel updates to different fields and independent channel additions survive", () => {
  const local = { ...base, title: "토요일", inputs: [{ ...input, note: "SM58" }, { ...input, id: "local" }] };
  const remote = { ...base, venue: "club-ff", inputs: [{ ...input, monitor: "Mix 2" }, { ...input, id: "remote" }] };
  const { document, conflicts } = mergeRider(base, local, remote);
  assert.equal(conflicts, 0);
  assert.equal(document.title, "토요일");
  assert.equal(document.venue, "club-ff");
  assert.equal(document.inputs[0].note, "SM58");
  assert.equal(document.inputs[0].monitor, "Mix 2");
  assert.deepEqual(document.inputs.map(row => row.id), ["row", "remote", "local"]);
});

test("concurrent position changes resolve atomically and preserve disjoint changes", () => {
  const start = { ...base, inputs: [{ ...input, x: 3, y: 4 }] };
  const local = { ...start, notes: "추가 요청", inputs: [{ ...start.inputs[0], x: 7 }] };
  const remote = { ...start, title: "공연", inputs: [{ ...start.inputs[0], y: 9 }] };
  for (const side of ["local", "remote"]) {
    const { document, conflicts } = mergeRider(start, local, remote, side);
    assert.equal(conflicts, 1);
    const [{x, y}] = document.inputs;
    assert.deepEqual([x, y], side === "local" ? [7, 4] : [3, 9]);
    assert.equal(document.notes, "추가 요청");
    assert.equal(document.title, "공연");
  }
});

test("remove-versus-edit asks before deleting the edited row", () => {
  const local = { ...base, inputs: [] };
  const remote = { ...base, inputs: [{ ...input, monitor: "IEM" }] };
  assert.equal(mergeRider(base, local, remote).conflicts, 1);
  assert.deepEqual(mergeRider(base, local, remote).document.inputs, remote.inputs);
  assert.deepEqual(mergeRider(base, local, remote, "local").document.inputs, []);
  const unchanged = { ...base, inputs: [Object.fromEntries(Object.entries(input).reverse())] };
  assert.deepEqual(mergeRider(base, local, unchanged).document.inputs, []);
});

test("resolution descriptions identify conflicted fields and retain complete multiline values", () => {
  const legacyInput = { ...input, position: "앞 중앙" };
  const baseWithPlacement = { ...base, inputs: [legacyInput] };
  const local = { ...base, notes: "첫 줄\n내 둘째 줄", inputs: [] };
  const remote = { ...base, notes: "첫 줄\n팀원 둘째 줄", inputs: [{ ...legacyInput, monitor: "IEM" }] };
  assert.deepEqual(mergeRider(baseWithPlacement, local, remote).details, [
    { label: "추가 요청 사항", local: "첫 줄\n내 둘째 줄", remote: "첫 줄\n팀원 둘째 줄" },
    { label: "채널 1 (보컬)", local: "삭제됨", remote: "보컬 · 마이크 · 앞 중앙 · IEM" },
  ]);
});

test("two members can build the same team sheet from an existing rider", () => {
  const rehearsal = { id: "check", label: "리허설", date: "2026-12-01", start: "16:00", end: "16:20" };
  const local = { ...base, preproduction: { ...emptyPreproduction(), productionName: "합동 공연", rehearsals: [rehearsal] } };
  const remote = { ...base, preproduction: { ...emptyPreproduction(), song: "첫 곡", contacts: [{ id: "foh", role: "FOH", name: "테스트", contact: "" }] } };
  const initial = mergeRider(base, local, remote);
  assert.equal(initial.conflicts, 0);
  const combined = initial.document;
  assert.equal(combined.preproduction.productionName, "합동 공연");
  assert.equal(combined.preproduction.song, "첫 곡");
  assert.equal(combined.preproduction.contacts[0].id, "foh");

  const edit = (changes) => ({ ...combined, preproduction: { ...combined.preproduction, rehearsals: [{ ...rehearsal, ...changes }] } });
  assert.deepEqual(mergeRider(combined, edit({ start: "16:05" }), edit({ end: "16:25" })).document.preproduction.rehearsals,
    [{ ...rehearsal, start: "16:05", end: "16:25" }]);
  const clash = mergeRider(combined, edit({ end: "16:22" }), edit({ end: "16:25" }));
  assert.equal(clash.conflicts, 1);
  assert.match(clash.details[0].label, /리허설.*종료/);
});

test("merge identifies different people on the same part and includes their requests", () => {
  const performers = [{ id: "g1", part: "기타", name: "서윤" }, { id: "g2", part: "기타", name: "하림" }];
  const start = { ...base, preproduction: { ...emptyPreproduction(), performers } };
  const edit = (rows) => ({ ...start, preproduction: { ...start.preproduction, performers: rows } });
  const local = edit([performers[0], { ...performers[1], request: "앰프 A", monitor: "앞 웨지", note: "첫 리허설" }]);
  const remote = edit([performers[0], { ...performers[1], request: "앰프 B", monitor: "인이어", note: "둘째 리허설" }]);
  assert.deepEqual(mergeRider(start, local, remote).details.map(({ label }) => label), [
    "연주자 2 (기타 · 하림) / 공연장 요청",
    "연주자 2 (기타 · 하림) / 모니터 요청",
    "연주자 2 (기타 · 하림) / 특이사항",
  ]);
  assert.match(mergeRider(start, edit([performers[0]]), remote).details[0].remote, /앰프 B/);
});
