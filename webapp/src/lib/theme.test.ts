// The course map: prerequisites must exist and come earlier, so the map is acyclic and 00–10 stays a valid order.
import assert from "node:assert/strict";
import { test } from "node:test";
import { MODULES, mapEdges } from "./theme.ts";

test("every prerequisite exists and comes earlier in the course", () => {
  const at = new Map(MODULES.map((m, i) => [m.id, i]));
  for (const [i, m] of MODULES.entries())
    for (const p of m.prereqs) assert.ok((at.get(p) ?? Infinity) < i, `${m.id} <- ${p}`);
});

test("map edges drop prerequisites already implied by another", () => {
  const e = mapEdges().map(([a, b]) => `${a}>${b}`);
  assert.ok(!e.includes("linear>graphs"), "linear reaches graphs through trees and heaps");
  assert.ok(e.includes("heaps>graphs") && e.includes("dc>bst"));
  assert.ok(MODULES.slice(1).every((m) => e.some((x) => x.endsWith(">" + m.id))), "every module but 00 has an incoming edge");
});
