import assert from "node:assert/strict";
import { test } from "node:test";
import { collectPerformerRequests, collectRehearsals, collectRiderShows } from "../lib/rider-show-overview.ts";

test("groups only complete production keys and orders teams and rehearsals separately", () => {
  const files = [
    { id: "two", title: "팀 2", show: { productionName: "MATRIX  라이브", date: "2026-11-21", order: "2", rehearsals: [
      { date: "2026-11-20", start: "16:30" }, { date: "2026-11-21", start: "10:00" },
    ] } },
    { id: "one", title: "팀 1", show: { productionName: "matrix 라이브", date: "2026-11-21", order: "1", rehearsals: [
      { date: "2026-11-20", start: "17:00" }, { date: "", start: "08:00" },
    ] } },
    { id: "other-day", title: "다른 날", show: { productionName: "matrix 라이브", date: "2026-11-22" } },
    { id: "no-date", title: "날짜 미정", show: { productionName: "MATRIX 라이브" } },
    { id: "legacy", title: "이전 자료" },
  ];
  const shows = collectRiderShows(files);
  assert.deepEqual(shows.map(show => show.date), ["2026-11-22", "2026-11-21"]);
  assert.deepEqual(shows[1].teams.map(team => team.id), ["one", "two"]);
  assert.deepEqual(collectRehearsals(shows[1]).map(slot => slot.start), ["16:30", "17:00", "10:00"]);
});

test("distinguishes two people sharing a part and includes non-equipment requests", () => {
  const team = { show: { performers: [
    { part: "보컬", name: "가수 A", mic: "유선", monitor: "보컬 위주", wedge: "M1 · 앞 중앙" },
    { part: "보컬", name: "가수 B", request: "스탠드 추가", note: "객석 기준 왼쪽" },
    { part: "기타", name: "연주자 C" },
  ] } };
  const results = collectPerformerRequests(team);
  assert.deepEqual(results.map(person => person.label), ["보컬 · 가수 A", "보컬 · 가수 B"]);
  assert.equal(results[0].monitor, "모니터 스피커 M1 · 앞 중앙");
  assert.equal(results[1].request, "스탠드 추가");
  assert.equal(results[1].note, "객석 기준 왼쪽");
});
