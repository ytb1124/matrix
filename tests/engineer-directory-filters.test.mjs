import assert from "node:assert/strict";
import { test } from "node:test";
import { directoryRoleLabel, directoryRoleOptions, directoryGenreLabel, directoryTextOptions, normalizeFilterText } from "../lib/engineer-directory-filters.ts";

test("role aliases share one option and every original spelling still matches it", () => {
  const roles = ["sound engineer", "Sound Engineer", "Ｓｏｕｎｄ Engineer", "라이브 믹싱 (콘솔 운용)"];
  const options = directoryTextOptions(roles, directoryRoleLabel);
  assert.equal(options.length, 2);
  const selected = options.find(([, label]) => label === "음향 엔지니어")[0];
  assert.ok(roles.slice(0, 3).every((role) => normalizeFilterText(directoryRoleLabel(role)) === selected));
  assert.equal(directoryRoleLabel(roles[3]), "라이브 믹싱 (FOH)");
});

test("genre aliases merge without discarding custom profile tags", () => {
  const options = directoryTextOptions(["LIVE", "live sound", "라이브", "락", "Rock", "록", "밴드음악", "밴드", " 퓨전국악 ", " "], directoryGenreLabel);
  assert.deepEqual(new Set(options.map(([, label]) => label)), new Set(["라이브", "록", "밴드", "퓨전국악"]));
  assert.equal(directoryGenreLabel("live sound"), directoryGenreLabel("라이브"));
  assert.equal(directoryGenreLabel("특수 장르"), "특수 장르");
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
