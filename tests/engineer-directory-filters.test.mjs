import assert from "node:assert/strict";
import { test } from "node:test";
import { directoryRoleLabel, directoryRoleOptions, directoryGenreLabels, directoryGenreOptions, directoryTextOptions, normalizeFilterText } from "../lib/engineer-directory-filters.ts";

test("role aliases share one option and every original spelling still matches it", () => {
  const roles = ["sound engineer", "Sound Engineer", "Ｓｏｕｎｄ Engineer", "라이브 믹싱 (콘솔 운용)"];
  const options = directoryTextOptions(roles, directoryRoleLabel);
  assert.equal(options.length, 2);
  const selected = options.find(([, label]) => label === "음향 엔지니어")[0];
  assert.ok(roles.slice(0, 3).every((role) => normalizeFilterText(directoryRoleLabel(role)) === selected));
  assert.equal(directoryRoleLabel(roles[3]), "라이브 믹싱 (FOH)");
});

test("genre options group related tags and show only groups present in the directory", () => {
  const tags = ["LIVE", "live sound", "콘서트", "락", "Rock", "밴드음악", "Indie", " 퓨전국악 ", "특수 장르", " "];
  assert.deepEqual(directoryGenreOptions(tags).map(([, label]) => label), ["밴드 · 록 · 인디", "국악", "라이브 공연", "기타"]);
  assert.deepEqual(directoryGenreLabels(["Band", "인디", "Rock"]), ["밴드 · 록 · 인디"]);
  assert.deepEqual(directoryGenreLabels(["공연음향", "페스티벌", "Live Sound"]), ["라이브 공연"]);
  assert.deepEqual(directoryGenreLabels(["기업 행사·컨퍼런스", "행사조명", "팬미팅"]), ["행사 · 전시"]);
  assert.deepEqual(directoryGenreLabels(["교회조명", "CCM", "예배·워십"]), ["예배 · CCM"]);
  assert.equal(tags[8], "특수 장르");
});

test("compound genre tags can match multiple groups without splitting common spellings", () => {
  assert.deepEqual(directoryGenreLabels(["Ｋ‑ｐｏｐ ／ 재즈", "R & B", "연극·뮤지컬", "방송·녹음", "singersong-writer"]),
    ["팝 · 발라드", "재즈 · 블루스", "힙합 · R&B", "뮤지컬 · 연극", "방송 · 녹음", "어쿠스틱 · 포크"]);
  assert.deepEqual(directoryGenreLabels(["팝, 미래 장르"]), ["팝 · 발라드", "기타"]);
  assert.deepEqual(directoryGenreLabels([" · / ; ", ""]), []);
});

test("role options group custom values under 기타 in work-area order without changing source text", () => {
  const roles = ["음향 기초 교육", "FOH", "Custom role", " "];
  assert.deepEqual(directoryRoleOptions(roles), [
    [normalizeFilterText("라이브 믹싱 (FOH)"), "라이브 믹싱 (FOH)"],
    [normalizeFilterText("기타"), "기타"],
  ]);
  assert.equal(directoryRoleLabel(roles[0]), "기타");
  assert.equal(directoryRoleLabel(roles[2]), "기타");
  assert.equal(roles[0], "음향 기초 교육");
});
