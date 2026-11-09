import assert from "node:assert/strict";
import { test } from "node:test";
import { loadAdminDashboard } from "../lib/admin-dashboard.ts";

function fixture(overrides = {}) {
  const queries = [];
  const client = {
    rpc(name) { assert.equal(name, "list_admin_activity"); queries.push({ table: "activity_rpc" }); const result = overrides.adminActivity ?? { data: [], error: null }; return Promise.resolve(result); },
    from(table) {
      const query = { table, filters: [] };
      queries.push(query);
      const chain = {
        select(columns, options) { query.columns = columns; query.options = options; return chain; },
        eq(...args) { query.filters.push(["eq", ...args]); return chain; },
        not(...args) { query.filters.push(["not", ...args]); return chain; },
        gte(...args) { query.filters.push(["gte", ...args]); return chain; },
        lte(...args) { query.filters.push(["lte", ...args]); return chain; },
        order(...args) { query.order = args; (query.orders ??= []).push(args); return chain; },
        limit(limit) { query.limit = limit; return chain; },
        then(resolve, reject) {
          const key = table === "venues" && !query.options?.head ? "recent" : table === "engineers" && query.filters.some((f) => f[2] === "pending") ? "pending" : table;
          if (overrides[key] instanceof Error) return Promise.reject(overrides[key]).then(resolve, reject);
          return Promise.resolve(overrides[key] ?? (query.options?.head ? { count: 0, data: null, error: null } : { data: [], error: null })).then(resolve, reject);
        },
      };
      return chain;
    },
  };
  return { client, queries };
}

test("only confirmed counts become numbers; failed queries stay null without hiding other data", async () => {
  const { client } = fixture({ venues: { count: 42, error: null }, engineers: { count: null, error: { message: "denied" } }, pending: new Error("offline") });
  const data = await loadAdminDashboard(client);
  assert.equal(data.venues, 42);
  assert.equal(data.engineers, null);
  assert.equal(data.pendingEngineers, null);
  assert.equal(data.pendingCorrections, 0);
  assert.deepEqual(data.errors, ["공개 엔지니어", "등록 요청"]);
});

test("uninstalled traffic table remains setup state; no member counts or auth user data requested", async () => {
  const { client, queries } = fixture({ site_daily_pageviews: { data: null, error: { code: "PGRST205" } } });
  const data = await loadAdminDashboard(client);
  assert.equal(data.traffic, null);
  assert.deepEqual(data.errors, []);
  assert.ok(!queries.some((query) => /auth|users|members/.test(query.table)));
  assert.deepEqual(queries.find((query) => query.table === "engineers").filters, [["eq", "status", "approved"], ["eq", "is_public", true], ["eq", "consent_confirmed", true]]);
  assert.equal(queries.find((query) => query.columns === "id,name,area_label,updated_at").limit, 5);
  const traffic = queries.find((query) => query.table === "site_daily_pageviews");
  assert.equal(traffic.filters.find((f) => f[0] === "lte")[2], data.today);
  assert.equal(traffic.columns, "day,views");
});

test("dashboard loads account activity from the restricted RPC and reports failures", async () => {
  const activity = { user_id: "admin-1", display_name: "운영 관리자", email: "admin@example.test", last_seen_at: "2026-10-20T07:00:00Z" };
  const { client, queries } = fixture({ adminActivity: { data: [activity], error: null } });
  const data = await loadAdminDashboard(client);
  assert.deepEqual(data.adminActivity, [activity]);
  assert.equal(queries.filter(query => query.table === "activity_rpc").length, 1);
  assert.ok(!queries.some(query => query.table === "admin_login_events"));
  const failed = await loadAdminDashboard(fixture({ adminActivity: { data: null, error: { message: "denied" } } }).client);
  assert.equal(failed.adminActivity, null);
  assert.ok(failed.errors.includes("관리자 최근 접속"));
  assert.equal(failed.venues, 0);
});
