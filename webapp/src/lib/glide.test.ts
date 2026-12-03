import assert from "node:assert/strict";
import { test } from "node:test";
import { blend, easeOutQuint } from "./glide.ts";

test("blend interpolates shared ids and places new ids at their target", () => {
  const from = new Map([["a", [0, 0]]]);
  const to = new Map([["a", [10, 20]], ["b", [5, 5]]]);
  assert.deepEqual(blend(from, to, 0).get("a"), [0, 0]);
  assert.deepEqual(blend(from, to, 0.5).get("a"), [5, 10]);
  assert.deepEqual(blend(from, to, 1).get("a"), [10, 20]);
  assert.deepEqual(blend(from, to, 0.5).get("b"), [5, 5]);
  assert.equal(blend(from, to, 0.5).size, 2);
});

test("easing runs from 0 to 1 and clamps", () => {
  assert.equal(easeOutQuint(0), 0);
  assert.equal(easeOutQuint(1), 1);
  assert.equal(easeOutQuint(2), 1);
  assert.ok(easeOutQuint(0.5) > 0.5);
});
