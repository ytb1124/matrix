import assert from "node:assert/strict";
import { test } from "node:test";
import { loadAccountPage, loadMemberOverview } from "../lib/account-management.ts";

const now = new Date("2026-10-25T09:00:00Z");
function fixture(rows, error = null) {
  const calls = [];
  return { calls, rpc: async (name, params) => {
    assert.equal(name, "admin_account_management");
    assert.equal(params.p_view, "members");
    calls.push(params);
    return { error, data: { total: rows.length, items: rows.slice(params.p_offset, params.p_offset + params.p_limit) } };
  } };
}
const member = (id, created_at) => ({ id, created_at });

test("Korean midnight and inclusive seven-day window use the same member population", async () => {
  const client = fixture([
    member("today", "2026-10-24T15:00:00Z"),
    member("yesterday", "2026-10-24T14:59:59Z"),
    member("first-day", "2026-10-18T15:00:00Z"),
    member("old", "2026-10-18T14:59:59Z"),
  ]);
  const result = await loadMemberOverview(client, "", now);
  assert.equal(result.total, 4);
  assert.deepEqual(result.todayMembers.map(row => row.id), ["today"]);
  assert.deepEqual(result.recentMembers.map(row => row.id), ["today", "yesterday", "first-day"]);
});

test("counts traverse more than one RPC page and stop after the date boundary", async () => {
  const rows = Array.from({ length: 120 }, (_, id) => member(String(id), id < 75 ? "2026-10-25T01:00:00Z" : "2026-10-01T01:00:00Z"));
  const client = fixture(rows);
  const result = await loadMemberOverview(client, " test ", now);
  assert.equal(result.total, 120);
  assert.equal(result.todayMembers.length, 75);
  assert.equal(client.calls.length, 2);
  assert.equal(client.calls[0].p_search, "test");
  assert.deepEqual(client.calls.map(call => call.p_offset), [0, 50]);
});

test("filtered member lists paginate their matching population", async () => {
  const rows = Array.from({ length: 25 }, (_, id) => member(String(id), new Date().toISOString()));
  const result = await loadAccountPage(fixture(rows), "members", "", "today", 1);
  assert.equal(result.total, 25);
  assert.equal(result.items.length, 5);
  assert.equal(result.items[0].id, "20");
});

test("permission and partial-page failures never become zero or incomplete counts", async () => {
  await assert.rejects(loadMemberOverview(fixture([], { message: "denied" }), "", now));
  const client = fixture(Array.from({ length: 60 }, (_, id) => member(String(id), "2026-10-25T01:00:00Z")));
  const rpc = client.rpc;
  client.rpc = (name, params) => params.p_offset > 0 ? Promise.resolve({ error: { message: "offline" } }) : rpc(name, params);
  await assert.rejects(loadMemberOverview(client, "", now));
});
