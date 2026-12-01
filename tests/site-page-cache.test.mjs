import assert from "node:assert/strict";
import { test } from "node:test";
import { publicPageCacheKey, servePublicPage, storePublicPage } from "../workers/site-page-cache.ts";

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
  assert.equal(publicPageCacheKey(documentRequest("/", {}, "HEAD"), "new-version"), undefined);
  assert.equal(publicPageCacheKey(documentRequest("/")), undefined);
});

test("cache stores no cookies and restores only the path's language preference", async () => {
  const html = new Response("<html lang=en></html>", {
    headers: { "content-type": "text/html", "content-language": "en", "set-cookie": "matrix_locale=en; Path=/", "cache-control": "no-store" },
  });
  const stored = storePublicPage(html);
  assert.equal(stored.headers.has("set-cookie"), false);
  assert.equal(stored.headers.get("cache-control"), "public, max-age=60");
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
