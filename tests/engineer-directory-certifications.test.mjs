import assert from "node:assert/strict";
import { test } from "node:test";
import { toEngineerDirectoryEntry } from "../lib/engineer-directory-entry.ts";
import { directoryTextOptions, normalizeFilterText } from "../lib/engineer-directory-filters.ts";

test("directory serialization preserves certification names and issuers for filtering and search", () => {
  const certifications = [{ name: "무대음향 3급", issuer: "문화체육관광부", date: "2023-01-01" }];
  const entry = toEngineerDirectoryEntry({ certifications, venues: [] });
  assert.deepEqual(entry.certifications, [{ name: "무대음향 3급", issuer: "문화체육관광부" }]);
  assert.equal(toEngineerDirectoryEntry({ venues: [] }).certifications, undefined);
  assert.deepEqual(toEngineerDirectoryEntry({ certifications: [], venues: [] }).certifications, []);
});

test("certification options merge spacing and case variants while preserving grades and custom names", () => {
  const names = ["Dante Level 1", " dante level 1 ", "Ｄａｎｔｅ Level 1", "무대음향 3급", "무대음향 2급", "Smaart 교육", " "];
  const options = directoryTextOptions(names, (name) => name.trim());
  assert.equal(options.length, 4);
  const selected = options.find(([, label]) => label === "Dante Level 1")[0];
  assert.ok(names.slice(0, 3).every((name) => normalizeFilterText(name) === selected));
  assert.ok(options.some(([, label]) => label === "무대음향 3급"));
  assert.ok(options.some(([, label]) => label === "무대음향 2급"));
  assert.ok(options.some(([, label]) => label === "Smaart 교육"));
});

test("known credential aliases share one filter option while retaining grades and free text", async () => {
  const { directoryCertificationLabel } = await import("../lib/engineer-directory-filters.ts");
  const names = ["무대예술전문인 무대음향 3급", "무대예술전문인 무대음향 3급 (2023)", "무대예술전문인 무대음향(3급)", "무대예술전문인 음향 3급"];
  const canonical = "무대예술전문인 무대음향 3급";
  assert.ok(names.every((name) => directoryCertificationLabel(name) === canonical));
  assert.deepEqual(directoryTextOptions(names, directoryCertificationLabel), [[normalizeFilterText(canonical), canonical]]);
  assert.equal(directoryCertificationLabel("무대음향 2급"), "무대예술전문인 무대음향 2급");
  assert.equal(directoryCertificationLabel("운전면허증 1종보통"), "운전면허 1종 보통");
  assert.equal(directoryCertificationLabel("Smaart 교육 (2025)"), "Smaart 교육 (2025)");
  assert.equal(directoryCertificationLabel("무대예술전문인 무대기계 3급"), "무대예술전문인 무대기계 3급");
});
