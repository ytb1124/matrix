import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { observeAdminSession } from "../lib/admin-session.ts";
function fixture(options = {}) {
    let callback = () => { };
    let insideAuthCallback = false;
    let userId = options.initialUser === undefined ? "admin-1" : options.initialUser;
    const states = [];
    const checks = [];
    let loads = 0;
    const session = (id) => id ? { user: { id } } : null;
    const client = {
        auth: {
            getSession: async () => ({ data: { session: session(userId) } }),
            onAuthStateChange(handler) { callback = handler; return { data: { subscription: { unsubscribe() { } } } }; },
        },
        from() {
            assert.equal(insideAuthCallback, false, "API calls must leave the auth lock first");
            return { select: () => ({ eq: (_key, id) => ({ maybeSingle: () => {
                            checks.push(id);
                            return options.permission?.(id) ?? Promise.resolve({ data: { user_id: id }, error: null });
                        } }) }) };
        },
    };
    const stop = observeAdminSession(client, (state) => states.push(state), () => { loads++; });
    return {
        states, checks, stop, get loads() { return loads; },
        emit(event, id = userId) {
            userId = id;
            insideAuthCallback = true;
            try {
                callback(event, session(id));
            }
            finally {
                insideAuthCallback = false;
            }
        },
    };
}
test("refocusing and token refresh do not recheck access, reload data, or unmount the editor", async () => {
    const f = fixture();
    await delay(0);
    assert.deepEqual(f.states, ["checking", "admin"]);
    for (const event of ["INITIAL_SESSION", "SIGNED_IN", "TOKEN_REFRESHED", "USER_UPDATED"]) {
        f.emit(event);
        await delay(0);
    }
    assert.deepEqual(f.states, ["checking", "admin"]);
    assert.deepEqual(f.checks, ["admin-1"]);
    assert.equal(f.loads, 1);
    f.stop();
});
test("a different account is checked again and loads its own data", async () => {
    const f = fixture();
    await delay(0);
    f.emit("SIGNED_IN", "admin-2");
    await delay(0);
    assert.deepEqual(f.checks, ["admin-1", "admin-2"]);
    assert.equal(f.loads, 2);
    assert.deepEqual(f.states, ["checking", "admin", "checking", "admin"]);
    f.stop();
});
test("a signed-out session closes access and signing in again performs a fresh check", async () => {
    const f = fixture();
    await delay(0);
    f.emit("SIGNED_OUT", null);
    await delay(0);
    assert.equal(f.states.at(-1), "signed_out");
    f.emit("SIGNED_IN", "admin-1");
    await delay(0);
    assert.equal(f.loads, 2);
    assert.equal(f.states.at(-1), "admin");
    f.stop();
});
test("sign-out invalidates an in-flight permission result", async () => {
    let resolve;
    const pending = new Promise((done) => { resolve = done; });
    const f = fixture({ permission: () => pending });
    await delay(0);
    f.emit("SIGNED_OUT", null);
    await delay(0);
    resolve({ data: { user_id: "admin-1" }, error: null });
    await delay(0);
    assert.equal(f.states.at(-1), "signed_out");
    assert.equal(f.loads, 0);
    f.stop();
});
test("an account without admin permission cannot open the workspace", async () => {
    const f = fixture({ permission: async () => ({ data: null, error: null }) });
    await delay(0);
    assert.equal(f.states.at(-1), "denied");
    assert.equal(f.loads, 0);
    f.stop();
});
test("only the latest queued auth event is applied", async () => {
    const f = fixture();
    await delay(0);
    f.emit("SIGNED_OUT", null);
    f.emit("SIGNED_IN", "admin-1");
    await delay(0);
    assert.equal(f.states.at(-1), "admin");
    assert.equal(f.loads, 1);
    f.stop();
});
test("unsubscribing cancels queued checks", async () => {
    const f = fixture({ initialUser: null });
    await delay(0);
    f.emit("SIGNED_IN", "admin-1");
    f.stop();
    await delay(0);
    assert.equal(f.loads, 0);
    assert.deepEqual(f.checks, []);
});
