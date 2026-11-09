import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { createClient } from "@supabase/supabase-js";
import { authCompletionPath, accountAuthError, authCallbackError, authCallbackUrl, kakaoAuthUrl, observeSiteSession, safeAuthNext, siteAccount } from "../lib/account-auth.ts";

test("Kakao OAuth uses the existing Supabase project and does not require email consent", async () => {
  const client = createClient("https://example.supabase.co", "public-test-key", { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const callback = authCallbackUrl("https://stagematrix.site", "/engineers/me?profile=engineer-1");
  const url = new URL(await kakaoAuthUrl(client.auth, callback));
  assert.equal(url.origin, "https://example.supabase.co");
  assert.equal(url.pathname, "/auth/v1/authorize");
  assert.equal(url.searchParams.get("provider"), "kakao");
  assert.equal(url.searchParams.get("scopes"), null, "additional scopes would preserve the provider's unwanted defaults");
  assert.equal(url.searchParams.get("scope"), "profile_nickname");
  assert.equal(url.searchParams.get("redirect_to"), callback);
  assert.equal(new URL(callback).searchParams.get("next"), "/engineers/me?profile=engineer-1");
});

test("connecting an existing account links an identity instead of signing into a different user", async () => {
  let links = 0;
  const url = await kakaoAuthUrl({
    signInWithOAuth: async () => { throw new Error("must not replace the logged-in account"); },
    linkIdentity: async (credentials) => {
      links++;
      assert.equal(credentials.provider, "kakao");
      assert.equal(credentials.options.skipBrowserRedirect, true);
      assert.deepEqual(credentials.options.queryParams, { scope: "profile_nickname" });
      assert.equal(credentials.options.scopes, undefined);
      return { data: { url: "https://kauth.kakao.com/oauth/authorize" }, error: null };
    },
  }, "https://stagematrix.site/auth/callback", true);
  assert.equal(links, 1);
  assert.equal(url, "https://kauth.kakao.com/oauth/authorize");
});

test("failed identity linking and missing OAuth URLs cannot become a successful redirect", async () => {
  const error = { code: "identity_already_exists" };
  await assert.rejects(kakaoAuthUrl({ linkIdentity: async () => ({ data: { url: null }, error }) }, "https://stagematrix.site/auth/callback", true), (actual) => actual === error);
  await assert.rejects(kakaoAuthUrl({ signInWithOAuth: async () => ({ data: { url: null }, error: null }) }, "https://stagematrix.site/auth/callback"), /Missing OAuth URL/);
});

test("redirects preserve site paths and prevent external URLs and login loops", () => {
  assert.equal(safeAuthNext("/venues?q=홍대#map"), "/venues?q=%ED%99%8D%EB%8C%80#map");
  for (const path of [null, "https://evil.test", "//evil.test", "/\\evil.test", "/\nevil.test", "/login?next=/login", "/auth/callback?next=/", "/./login"]) assert.equal(safeAuthNext(path), "/");
  assert.equal(new URL(authCallbackUrl("https://stagematrix.site", "//evil.test")).searchParams.get("next"), "/");
});

test("Kakao users without email keep the same immutable profile owner ID", () => {
  const kakao = siteAccount({ id: "same-owner", user_metadata: { name: "음향 엔지니어" }, identities: [{ provider: "kakao" }] });
  assert.deepEqual(kakao, { id: "same-owner", email: "", name: "음향 엔지니어", kakaoLinked: true });
  assert.equal(siteAccount({ id: "same-owner", email: "old@example.test", identities: [{ provider: "email" }, { provider: "kakao" }] }).id, kakao.id);
  assert.equal(siteAccount(null), null);
});

test("provider cancellation, expired links, and failures produce recovery text without raw provider content", () => {
  assert.match(authCallbackError("https://stagematrix.site/auth/callback#error=access_denied&error_description=private-provider-text"), /취소/);
  assert.match(authCallbackError("https://stagematrix.site/auth/callback?error_code=otp_expired"), /만료/);
  assert.match(authCallbackError("https://stagematrix.site/auth/callback#error_code=identity_already_exists"), /다른 회원/);
  assert.equal(authCallbackError("https://stagematrix.site/auth/callback#access_token=private"), null);
  assert.doesNotMatch(accountAuthError(new Error("private-provider-text")), /private-provider-text/);
  assert.match(accountAuthError({ status: 429 }), /제한/);
  assert.match(accountAuthError(new TypeError("Failed to fetch")), /인터넷 연결/);
});

function sessionFixture(initialSession) {
  let handler;
  let resolve;
  let unsubscribed = false;
  const states = [], errors = [];
  const auth = {
    getSession: () => initialSession ?? new Promise((done) => { resolve = done; }),
    onAuthStateChange(callback) { handler = callback; return { data: { subscription: { unsubscribe() { unsubscribed = true; } } } }; },
  };
  const stop = observeSiteSession(auth, "https://stagematrix.site/", (user) => states.push(user), (error) => errors.push(error));
  return { states, errors, stop, emit: (event, user) => handler(event, user ? { user } : null), resolve: (user) => resolve({ data: { session: user ? { user } : null }, error: null }), get unsubscribed() { return unsubscribed; } };
}

test("a stale initial session cannot overwrite a newer login or sign-out", async () => {
  const f = sessionFixture();
  f.emit("SIGNED_IN", { id: "kakao-user" });
  f.resolve(null);
  await delay(0);
  assert.deepEqual(f.states, [{ id: "kakao-user" }]);
  f.emit("SIGNED_OUT", null);
  assert.equal(f.states.at(-1), null);
  f.stop();
  assert.equal(f.unsubscribed, true);
});

test("session failures stop loading, and unmounted observers ignore pending results", async () => {
  const failed = sessionFixture(Promise.reject(new TypeError("network")));
  await delay(0);
  assert.deepEqual(failed.states, [null]);
  assert.match(failed.errors[0], /인터넷 연결/);
  failed.stop();
  const unmounted = sessionFixture();
  unmounted.stop(); unmounted.resolve({ id: "stale" });
  await delay(0);
  assert.deepEqual(unmounted.states, []);
});


test("first Kakao login requires member setup without recursive account redirects", () => {
  const first = new URL(authCompletionPath("/engineers/me", true, false), "https://matrix.test");
  assert.equal(first.pathname, "/account");
  assert.equal(first.searchParams.get("next"), "/engineers/me");
  assert.equal(first.searchParams.get("setup"), "1");
  assert.equal(authCompletionPath("/admin", true, true), "/admin");
  assert.equal(authCompletionPath("/admin", false, false), "/admin");
  assert.equal(new URL(authCompletionPath("/account?setup=1&next=%2Fadmin", true, false), "https://matrix.test").searchParams.get("next"), "/admin");
});
