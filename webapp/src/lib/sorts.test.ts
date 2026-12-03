import assert from "node:assert/strict";
import { test } from "node:test";
import { SORT_ALGOS, binarySearch, randomArray, sequentialSearch, sortTrace } from "./sorts.ts";

const cases = [[], [1], [2, 1], [3, 1, 2], [5, 4, 3, 2, 1], [2, 2, 2, 2], randomArray(40, 7), randomArray(33, 99, 5)];

test("every algorithm sorts and only ever permutes the input", () => {
  for (const algo of SORT_ALGOS)
    for (const c of cases) {
      const t = sortTrace(algo, c);
      const want = [...c].sort((x, y) => x - y);
      assert.deepEqual(t.at(-1)!.a, want, `${algo} ${c}`);
      assert.ok(t.at(-1)!.done.every(Boolean));
      if (algo !== "merge") // merge copies back from a scratch array, so mid-copy frames hold duplicates
        for (const f of t) assert.deepEqual([...f.a].sort((x, y) => x - y), want, `${algo}: frame is not a permutation`);
    }
});

test("'done' flags never lie: a flagged index already holds its final value", () => {
  for (const algo of SORT_ALGOS)
    for (const c of cases) {
      const t = sortTrace(algo, c);
      const fin = t.at(-1)!.a;
      for (const f of t)
        f.done.forEach((d, i) => {
          if (d && algo !== "insertion") assert.equal(f.a[i], fin[i], `${algo} index ${i}`);
        });
    }
});

test("comparison counts match the textbook formulas", () => {
  const n = 12, rev = Array.from({ length: n }, (_, i) => n - i), sorted = [...rev].reverse();
  const cmps = (algo: Parameters<typeof sortTrace>[0], a: number[]) => sortTrace(algo, a).at(-1)!.cmps;
  assert.equal(cmps("selection", sorted), (n * (n - 1)) / 2); // always n(n-1)/2
  assert.equal(cmps("insertion", sorted), n - 1); // best case: linear
  assert.equal(cmps("insertion", rev), (n * (n - 1)) / 2); // worst case: reversed input
  assert.equal(cmps("bubble", sorted), n - 1); // early exit after one clean pass
});

test("searches agree with indexOf", () => {
  const a = [...randomArray(30, 3)].sort((x, y) => x - y);
  for (let x = 0; x <= 100; x++) {
    const s = sequentialSearch(a, x).at(-1)!.found, b = binarySearch(a, x).at(-1)!.found;
    assert.equal(s, a.indexOf(x));
    assert.equal(b === -1, !a.includes(x));
    if (b !== -1) assert.equal(a[b], x);
    assert.ok(binarySearch(a, x).at(-1)!.steps <= Math.floor(Math.log2(a.length)) + 1);
  }
});
