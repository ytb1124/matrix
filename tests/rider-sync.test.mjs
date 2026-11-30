import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyRider } from "../lib/technical-rider.ts";
import { reconcileRider, withDraft } from "../lib/rider-sync.ts";

const initial = { id: "doc", document: emptyRider(), role: "owner", revision: 0, plotRevision: 0, hasPlot: false };
const refresh = snapshot => structuredClone(snapshot);

test("remote save, plot attachment and role updates never make a clean editor write back", () => {
  const snapshots = [
    initial,
    { ...initial, plotRevision: 1, hasPlot: true },
    { ...initial, plotRevision: 1, hasPlot: true, revision: 1, document: { ...initial.document, title: "팀원 저장" } },
    { ...initial, plotRevision: 2, hasPlot: true, revision: 1, role: "editor", document: { ...initial.document, title: "팀원 저장" } },
  ];
  let editor = null;
  for (const snapshot of snapshots) {
    editor = reconcileRider(editor, refresh(snapshot));
    assert.strictEqual(editor.draft, editor.base.document);
    assert.strictEqual(reconcileRider(editor, refresh(snapshot)), editor);
  }
});

test("matching remote changes clear dirtiness without losing separate changes after plot metadata update", () => {
  const state = withDraft(initial, { ...initial.document, title: "새 공연" });
  const attached = reconcileRider(state, { ...refresh(initial), plotRevision: 1, hasPlot: true });
  assert.notStrictEqual(attached.draft, attached.base.document);
  assert.equal(attached.draft.title, "새 공연");
  const matched = reconcileRider(attached, { ...attached.base, revision: 1, document: refresh(state.draft) });
  assert.strictEqual(matched.draft, matched.base.document);
});

test("repeated polls preserve a conflict without churn, and viewer role clears it", () => {
  const state = withDraft(initial, { ...initial.document, title: "내 수정" });
  const remote = { ...initial, revision: 1, document: { ...initial.document, title: "팀원 수정" } };
  const conflict = reconcileRider(state, remote);
  assert.ok(conflict.conflict);
  assert.strictEqual(reconcileRider(conflict, refresh(remote)), conflict);
  const viewer = reconcileRider(conflict, { ...remote, role: "viewer" });
  assert.equal(viewer.conflict, undefined);
  assert.strictEqual(viewer.draft, viewer.base.document);
});
