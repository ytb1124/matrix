import assert from "node:assert/strict";
import { test } from "node:test";
import { publicPageCacheKey, serveCachedPage, servePublicPage, storePublicPage } from "../workers/site-page-cache.ts";

const origin = "https://stagematrix.site";
const documentRequest = (path, headers = {}, method = "GET") =>
  new Request(origin + path, { method, headers: { accept: "text/html", ...headers } });

test("only eligible public documents share a versioned cache across language preference cookies", () => {
  const key = publicPageCacheKey(documentRequest("/en/venues/club-victim"), "new-version");
  assert.equal(key.url, origin + "/en/venues/club-victim?__matrix_document=new-version");
  assert.equal(publicPageCacheKey(documentRequest("/en/venues/club-victim", { cookie: "matrix_locale=ko" }), "new-version").url, key.url);
  assert.notEqual(publicPageCacheKey(documentRequest("/venues/club-victim"), "new-version").url, key.url);
  assert.notEqual(publicPageCacheKey(documentRequest("/en/venues/club-victim"), "old-version").url, key.url);
  for (const path of ["/account", "/engineers/me", "/engineers/name", "/tools/rider", "/admin", "/venues?q=indie", "/venues?__matrix_document=new-version"]) {
    assert.equal(publicPageCacheKey(documentRequest(path), "new-version"), undefined, path);
  }
  for (const headers of [
    { cookie: "matrix_locale=ko; session=test" },
    { authorization: "Bearer test" },
    { RSC: "1" },
    { "Next-Router-State-Tree": "test" },
    { purpose: "prefetch" },
    { range: "bytes=0-127" },
    { accept: "text/x-component" },
  ]) {
    assert.equal(publicPageCacheKey(documentRequest("/venues", headers), "new-version"), undefined);
  }
  for (const request of [documentRequest("/", {}, "HEAD"), documentRequest("/", { accept: "*/*" }), new Request(origin + "/")]) {
    assert.equal(publicPageCacheKey(request, "new-version").url, origin + "/?__matrix_document=new-version");
  }
  assert.equal(publicPageCacheKey(documentRequest("/", {}, "POST"), "new-version"), undefined);
  assert.equal(publicPageCacheKey(documentRequest("/")), undefined);
});

test("cache stores no cookies and restores only the path's language preference", async () => {
  const html = new Response("<html lang=en></html>", {
    headers: { "content-type": "text/html", "content-language": "en", "set-cookie": "matrix_locale=en; Path=/", "cache-control": "no-store" },
  });
  const stored = storePublicPage(html);
  assert.equal(stored.headers.has("set-cookie"), false);
  assert.equal(stored.headers.get("cache-control"), "public, max-age=86400");
  assert.equal(html.headers.get("set-cookie"), "matrix_locale=en; Path=/");
  const hit = servePublicPage(stored, true);
  assert.equal(hit.headers.get("cache-control"), "no-store, must-revalidate");
  assert.match(hit.headers.get("set-cookie"), /^matrix_locale=en;/);
  assert.match(hit.headers.get("set-cookie"), /; Secure$/);
  assert.equal(await hit.text(), await html.text());

  assert.equal(storePublicPage(new Response("Overloaded", { status: 503 })), undefined);
  const privateHeaders = new Headers(html.headers);
  privateHeaders.append("set-cookie", "session=test; Path=/");
  assert.equal(storePublicPage(new Response("HTML", { headers: privateHeaders })), undefined);
  assert.equal(storePublicPage(new Response("Flight", { headers: { "content-type": "text/x-component", "content-language": "en" } })), undefined);
  assert.doesNotMatch(servePublicPage(storePublicPage(new Response("<html></html>", { headers: html.headers })), false).headers.get("set-cookie"), /; Secure/i);
});

function site(render) {
  const saved = new Map(), pending = [];
  const state = { time: 1_000_000, renders: 0, render };
  const cache = {
    match: async key => saved.get(key.url)?.clone(),
    put: async (key, response) => { saved.set(key.url, new Response(await response.arrayBuffer(), response)); },
  };
  state.get = async (method = "GET") => {
    const request = documentRequest("/", {}, method);
    const response = await serveCachedPage(request, publicPageCacheKey(request, "v"), {
      cache, now: () => state.time, waitUntil: promise => pending.push(promise),
      render: async page => { assert.equal(page.method, "GET"); state.renders++; return state.render(state.renders); },
    });
    const result = { status: response.status, body: await response.text(), cache: response.headers.get("x-matrix-document-cache"), headers: response.headers };
    while (pending.length) await pending.shift();
    return result;
  };
  return state;
}
const html = body => new Response(body, { headers: { "content-type": "text/html", "content-language": "ko" } });
const cpuLimit = () => { throw new Error("Worker exceeded CPU time limit."); };

test("recent copies are reused, then refreshed in the background, then rendered live", async () => {
  const page = site(n => html(`page ${n}`));
  assert.equal((await page.get()).body, "page 1");
  page.time += 59_000;
  assert.deepEqual([(await page.get()).cache, page.renders], ["hit", 1]);
  page.time += 2_000;
  const stale = await page.get();
  assert.deepEqual([stale.body, stale.cache, stale.headers.has("x-matrix-rendered-at")], ["page 1", "stale", false]);
  assert.equal((await page.get()).body, "page 2");
  page.time += 601_000;
  const live = await page.get();
  assert.deepEqual([live.body, live.cache], ["page 3", null]);
  const head = await page.get("HEAD");
  assert.deepEqual([head.status, head.body, page.renders], [200, "", 3]);
});

test("a render stopped by the CPU limit falls back to the saved copy", async () => {
  const page = site(() => html("saved"));
  await page.get();
  for (const failure of [cpuLimit, () => new Response("1102", { status: 503 }), () => new Response(new ReadableStream({
    start(controller) { controller.enqueue(new TextEncoder().encode("<html>")); }, pull(controller) { controller.error(new Error("cut off")); },
  }), { headers: html("").headers })]) {
    page.render = failure;
    for (const seconds of [61, 601]) {
      const before = page.time;
      page.time += seconds * 1000;
      const response = await page.get();
      assert.deepEqual([response.status, response.body, response.cache], [200, "saved", seconds === 61 ? "stale" : "fallback"]);
      page.time = before;
    }
  }
});

test("without a saved copy a failed render is retried once", async () => {
  const page = site(n => n === 1 ? cpuLimit() : html("second try"));
  assert.deepEqual([(await page.get()).body, page.renders], ["second try", 2]);
  const down = site(cpuLimit);
  const response = await down.get();
  assert.deepEqual([response.status, response.headers.get("retry-after"), down.renders], [503, "5", 2]);
});
