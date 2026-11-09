import assert from "node:assert/strict";
import { test } from "node:test";
import { accountManagementError, canAssignEngineer, loadAccountPage, normalizeLinkEmail, validateVerification } from "../lib/account-management.ts";

test("account pages use bounded server pagination, filters and a trimmed search", async () => {
  const result = await loadAccountPage({ rpc: async (name, parameters) => {
    assert.equal(name, "admin_account_management");
    assert.deepEqual(parameters, { p_view: "members", p_search: "user@example.test", p_filter: "kakao", p_offset: 40, p_limit: 20 });
    return { data: { items: [{ id: "member" }], total: 41 }, error: null };
  } }, "members", " user@example.test ", "kakao", 2);
  assert.equal(result.total, 41);
  assert.equal(result.items[0].id, "member");
});

test("failed and malformed responses do not pretend that the directory is empty", async () => {
  const error = { code: "42501", message: "permission denied" };
  await assert.rejects(loadAccountPage({ rpc: async () => ({ data: null, error }) }, "members"), (actual) => actual === error);
  await assert.rejects(loadAccountPage({ rpc: async () => ({ data: {}, error: null }) }, "members"), /응답/);
  assert.match(accountManagementError({ code: "PGRST202" }), /DB 설정/);
  assert.match(accountManagementError(error), /권한/);
});

test("assignment eligibility preserves existing owners and single-profile ownership", () => {
  const engineer = { owner_id: null, status: "approved" };
  const member = { providers: ["kakao"], engineer_id: null };
  assert.equal(canAssignEngineer(engineer, member), true);
  assert.equal(canAssignEngineer({ ...engineer, owner_id: "owner" }, member), false);
  assert.equal(canAssignEngineer({ ...engineer, status: "pending" }, member), false);
  assert.equal(canAssignEngineer(engineer, { ...member, providers: ["email"] }), false);
  assert.equal(canAssignEngineer(engineer, { ...member, engineer_id: "another-profile" }), false);
});

test("operator confirmation requires a real verification method and a bounded reason", () => {
  assert.equal(validateVerification("existing_contact", "  기존 연락처로 본인 확인  ", true), "기존 연락처로 본인 확인");
  assert.throws(() => validateVerification("existing_contact", "기존 연락처로 본인 확인", false), /같은 사람/);
  assert.throws(() => validateVerification("toString", "기존 연락처로 본인 확인", true), /확인 방법/);
  for (const note of ["짧음", " ", "a".repeat(1001)]) assert.throws(() => validateVerification("verified_email", note, true), /5~1000/);
});

test("private verification emails are normalized and validated before submission", () => {
  assert.equal(normalizeLinkEmail(" Owner@Example.Test "), "owner@example.test");
  for (const value of ["", "bad", "a b@example.test", "a@", "a@b", "x".repeat(250) + "@example.test"]) assert.throws(() => normalizeLinkEmail(value), /이메일/);
});
