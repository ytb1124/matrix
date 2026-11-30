import assert from "node:assert/strict";
import { test } from "node:test";
import { comparisonSearchParams, readComparisonSelection } from "../lib/venue-comparison.ts";

test("comparison links preserve chosen day, filters and unusual venue slugs across reload", () => {
  const slugs = ["홍대,공연장", "venue & hall"];
  const params = comparisonSearchParams("day=sunday&maxPrice=500000&capacityMin=100", slugs, true);
  const reloaded = new URL(`https://stagematrix.site/venues?${params}`).searchParams;
  assert.equal(reloaded.get("day"), "sunday");
  assert.equal(reloaded.get("maxPrice"), "500000");
  assert.equal(reloaded.get("capacityMin"), "100");
  assert.equal(reloaded.get("comparison"), "true");
  assert.deepEqual(readComparisonSelection(reloaded.get("compare"), slugs), slugs);
});

test("invalid, removed and duplicate venue selections cannot create empty comparison columns", () => {
  const available = ["a", "b", "c", "d", "e"];
  assert.deepEqual(readComparisonSelection('["a","removed","a",42,null,"b","c","d","e"]', available), ["a", "b", "c", "d"]);
  for (const invalid of [undefined, "", "not json", "null", "{}", '"a"']) {
    assert.deepEqual(readComparisonSelection(invalid, available), []);
  }
});

test("closing preserves selection and resetting removes stale comparison parameters", () => {
  const closed = comparisonSearchParams('day=friday&compare=old&comparison=true', ["a", "b"], false);
  assert.equal(closed.has("comparison"), false);
  assert.deepEqual(readComparisonSelection(closed.get("compare"), ["a", "b"]), ["a", "b"]);
  const reset = comparisonSearchParams(closed.toString(), [], true);
  assert.equal(reset.toString(), "day=friday");
  assert.equal(comparisonSearchParams("", ["a"], true).has("comparison"), false);
});
