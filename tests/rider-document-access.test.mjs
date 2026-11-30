import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";

test("private rider documents enforce account and role access, revisions, and revocation", async t => {
  const db = new PGlite();
  t.after(() => db.close());
  const ids = Array.from({ length: 5 }, (_, index) => `00000000-0000-4000-8000-00000000000${index}`);
  const [owner, editor, viewer, outsider, unverified] = ids;
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz, is_sso_user boolean default false);
    create function auth.uid() returns uuid language sql stable
      as 'select nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid';
  `);
  for (const [index, id] of ids.entries()) {
    await db.query("insert into auth.users (id,email,email_confirmed_at) values ($1,$2,case when $3 then now() else null end)",
      [id, `member${index}@example.com`, index !== 4]);
  }
  await db.exec(await readFile(new URL("../supabase/migrations/20261121000000_private_rider_documents.sql", import.meta.url), "utf8"));
  await db.exec(await readFile(new URL("../supabase/migrations/20261123000000_rider_monitor_equipment.sql", import.meta.url), "utf8"));
  async function as(id, role = "authenticated") {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id ?? ""]);
    await db.exec(role === "anon" ? "set role anon" : "set role authenticated");
  }
  async function call(action, id = null, doc = null, revision = null, email = null, role = null, member = null, pdf = null) {
    const { rows } = await db.query(
      "select public.matrix_rider_documents($1,$2,$3::jsonb,$4,$5,$6,$7,$8) as result",
      [action, id, doc && JSON.stringify(doc), revision, email, role, member, pdf],
    );
    return rows[0].result;
  }

  await as(null, "anon");
  await assert.rejects(call("list"), { code: "42501" });
  await as(owner);
  const doc = {
    title: "비공개 공연", version: 1, date: "2026-11-21", venue: "", notes: "", inputs: [],
    preproduction: {
      productionName: "합동 공연", order: "2", artist: "샘플 밴드",
      contacts: [{ id: "crew", role: "FOH", name: "기술 담당", contact: "private@example.invalid" }],
      rehearsals: [{ id: "slot", label: "리허설", date: "2026-11-21", start: "16:00", end: "16:30" }],
      performers: [{ id: "player", part: "EG", brings: "팀 지참", backline: "앰프", monitorEquipment: "무선 인이어" }],
      materials: [{ id: "material", url: "https://example.invalid/private" }],
    },
  };
  const created = await call("create", null, doc);
  assert.equal(created.role, "owner");
  assert.equal(created.revision, 1);
  assert.equal(created.plotRevision, 0);
  assert.equal(created.hasPlot, false);
  const id = created.id;
  const pdf = Buffer.from("%PDF-1.7\nfixture bytes\n%%EOF\n").toString("base64");
  async function putPlot(revision, data = pdf) {
    return call("plot_put", id, null, revision, null, null, null, data);
  }
  const ownList = await call("list");
  assert.deepEqual(ownList.map(item => item.id), [id]);
  assert.equal(ownList[0].show.productionName, "합동 공연");
  assert.equal(ownList[0].show.rehearsals[0].start, "16:00");
  assert.equal(ownList[0].show.performers[0].backline, "앰프");
  assert.deepEqual(ownList[0].show.contacts, [{ role: "FOH", name: "기술 담당" }]);
  assert.equal(ownList[0].show.performers[0].monitorEquipment, "무선 인이어");
  assert.equal(Object.hasOwn(ownList[0].show, "materials"), false);
  assert.equal(Object.hasOwn(ownList[0].show.performers[0], "brings"), false);
  await assert.rejects(db.query("select * from public.rider_documents"), { code: "42501" });
  await assert.rejects(db.query("select * from public.rider_document_plots"), { code: "42501" });
  await assert.rejects(putPlot(0, Buffer.from("fake PDF").toString("base64")), { code: "22023" });
  assert.deepEqual(await putPlot(0), { plotRevision: 1, hasPlot: true });
  assert.deepEqual(await putPlot(0), { conflict: true });

  await as(outsider);
  assert.deepEqual(await call("list"), []);
  assert.equal(await call("get", id), null);
  assert.equal(await call("plot_get", id), null);
  assert.equal(await call("invite", id, null, null, "member3@example.com", "editor"), null);

  await as(owner);
  for (const [email, level] of [
    [" MEMBER1@example.com ", "editor"], ["member2@example.com", "viewer"],
    ["unknown@example.com", "viewer"], ["member4@example.com", "viewer"],
  ]) {
    assert.equal(await call("invite", id, null, null, email, level), true);
  }
  const members = await call("members", id);
  assert.equal(members.length, 4);
  assert.ok(members.every(member => Object.keys(member).sort().join() === "email,id,role"));

  await as(unverified);
  assert.equal(await call("get", id), null);
  await as(owner);
  assert.equal(await call("invite", id, null, null, `MX-${unverified}`, "viewer"), true);
  const codeGrant = (await call("members", id)).find(row => row.email === `MX-${unverified}`);
  await as(unverified);
  assert.equal((await call("get", id)).role, "viewer");
  assert.deepEqual(await call("plot_get", id), { plotRevision: 1, pdf });
  assert.equal(await putPlot(1), null);
  assert.equal(await call("plot_remove", id, null, 1), null);
  await as(owner);
  assert.equal(await call("revoke", id, null, null, null, null, codeGrant.id), true);
  assert.equal(await call("invite", id, null, null, `MX-${editor}`, "viewer"), true);
  const overlapping = (await call("members", id)).find(row => row.email === `MX-${editor}`);
  await as(viewer);
  assert.equal((await call("get", id)).role, "viewer");
  assert.equal(await call("update", id, { ...doc, title: "viewer edit" }, 1), null);
  assert.equal(await call("members", id), null);
  assert.equal(await call("delete", id), null);

  await as(editor);
  assert.equal((await call("list")).length, 1);
  assert.equal((await call("list"))[0].role, "editor");
  assert.equal(await call("delete", id), null);
  const edited = await call("update", id, { ...doc, title: "편집자 수정" }, 1);
  assert.equal(edited.revision, 2);
  assert.equal(edited.document.title, "편집자 수정");
  assert.equal(edited.plotRevision, 1);
  assert.deepEqual(await putPlot(1), { plotRevision: 2, hasPlot: true });
  assert.equal(await call("revoke", id, null, null, null, null, members[0].id), null);

  await as(owner);
  assert.deepEqual(await call("update", id, { ...doc, title: "오래된 변경" }, 1), { conflict: true });
  assert.equal(await call("revoke", id, null, null, null, null, members.find(row => row.role === "editor").id), true);
  await as(editor);
  assert.equal((await call("get", id)).role, "viewer");
  await as(owner);
  assert.equal(await call("revoke", id, null, null, null, null, overlapping.id), true);
  await as(editor);
  assert.equal(await call("get", id), null);
  assert.equal(await call("plot_get", id), null);
  assert.equal(await putPlot(2), null);
  assert.equal(await call("update", id, doc, 2), null);
  // Older auth schemas can lack the optional SSO column. Email sharing
  // should continue to resolve a verified account there.
  await db.exec("reset role; alter table auth.users drop column is_sso_user");
  await as(owner);
  assert.equal(await call("invite", id, null, null, "member3@example.com", "viewer"), true);
  await as(outsider);
  assert.equal((await call("get", id)).role, "viewer");
  await as(owner);
  assert.deepEqual(await call("plot_remove", id, null, 2), { plotRevision: 3, hasPlot: false });
  assert.equal(await call("plot_get", id), null);
  assert.deepEqual(await putPlot(3), { plotRevision: 4, hasPlot: true });
  assert.equal(await call("delete", id), true);
  assert.equal(await call("delete", id), null);
  await db.exec("reset role");
  for (const table of ["rider_document_plots", "rider_document_members"]) {
    assert.equal((await db.query(`select count(*)::int as total from public.${table} where document_id = $1`, [id])).rows[0].total, 0);
  }
  await as(viewer);
  assert.deepEqual(await call("list"), []);
});
