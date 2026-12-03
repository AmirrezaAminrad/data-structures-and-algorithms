// Trees, search trees, heaps: each checked against an independent oracle.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Avl, bstDelete, bstFromKeys, bstInsert, bstSearch } from "./bst.ts";
import { buildHeap, heapExtract, heapInsert, heapSort, isHeap } from "./heap.ts";
import { randomArray } from "./sorts.ts";
import { checkRb, evalExpr, height, keys, node, parseExpr, rbValid, rebuild, toArray, traverse, type TNode } from "./trees.ts";

test("traversals reproduce the slides' example (slide 127)", () => {
  const t = rebuild("DBEACF", "ABDECF", "pre")!;
  assert.equal(keys(traverse(t, "pre")), "ABDECF");
  assert.equal(keys(traverse(t, "in")), "DBEACF");
  assert.equal(keys(traverse(t, "post")), "DEBFCA");
  assert.equal(keys(traverse(t, "level")), "ABCDEF");
  const big = rebuild("HDIBEAFJCG", "ABDHIECFJG", "pre")!;
  assert.equal(keys(traverse(big, "in")), "HDIBEAFJCG");
  // post-order + in-order rebuilds the same tree
  const again = rebuild("HDIBEAFJCG", keys(traverse(big, "post")), "post")!;
  assert.equal(keys(traverse(again, "pre")), "ABDHIECFJG");
  assert.throws(() => rebuild("ABC", "ABD", "pre"));
});

test("expression trees respect precedence and associativity", () => {
  const t = parseExpr("A+B*C");
  assert.equal(keys(traverse(t, "pre")), "+A*BC"); // slide 136
  assert.equal(keys(traverse(t, "post")), "ABC*+");
  assert.equal(evalExpr(parseExpr("2^3^2")), 512); // right-associative
  assert.equal(evalExpr(parseExpr("(1+2)*(10-4)/3")), 6);
  assert.equal(evalExpr(parseExpr("8-3-2")), 3); // left-associative
  for (const bad of ["A+", "(A+B", "A B", "A+*B", ")("]) assert.throws(() => parseExpr(bad), bad);
});

test("sequential representation puts children at 2i and 2i+1", () => {
  const t = node("A", node("B", node("D")), node("C", null, node("G")));
  const a = toArray(t).map((n) => (n ? n.key : null));
  assert.deepEqual(a, [null, "A", "B", "C", "D", null, null, "G"]);
});

const inorder = (t: TNode | null): number[] => traverse(t, "in").map((n) => n.key as number);

test("BST insert/search/delete keep the in-order sequence sorted (oracle: a Set)", () => {
  const keysIn = randomArray(200, 11, 60);
  const set = new Set<number>();
  let t: TNode | null = null;
  for (const k of keysIn) {
    t = bstInsert(t, k).tree;
    set.add(k);
    assert.deepEqual(inorder(t), [...set].sort((a, b) => a - b));
  }
  for (const k of randomArray(120, 5, 70)) {
    assert.equal(bstSearch(t, k).focus !== undefined, set.has(k));
    t = bstDelete(t, k).tree;
    set.delete(k);
    assert.deepEqual(inorder(t), [...set].sort((a, b) => a - b));
  }
});

test("BST deletion with two children uses the in-order successor (slide 153)", () => {
  const t = bstFromKeys([50, 25, 75, 13, 33, 66, 60, 70, 80]);
  const after = bstDelete(t, 50).tree!;
  assert.equal(after.key, 60);
});

test("AVL: invariants hold through 3000 random operations; height stays within 1.44 log2 n", () => {
  const avl = new Avl(), set = new Set<number>();
  const ks = randomArray(3000, 2024, 400);
  ks.forEach((k, i) => {
    if (i % 3 === 2) {
      avl.erase(k);
      set.delete(k);
    } else {
      avl.insert(k);
      set.add(k);
    }
    if (i % 50 === 0) avl.check();
    assert.deepEqual(inorder(avl.root), [...set].sort((a, b) => a - b));
  });
  avl.check();
  assert.ok(height(avl.root) <= 1.4404 * Math.log2(set.size + 2));
});

test("AVL: the four insertion cases rotate as slides 179-183 name them", () => {
  for (const [seq, kind, rot] of [
    [[3, 2, 1], "RR", 1],
    [[1, 2, 3], "LL", 1],
    [[3, 1, 2], "LR", 2],
    [[1, 3, 2], "RL", 2],
  ] as [number[], string, number][]) {
    const avl = new Avl();
    const steps = seq.flatMap((k) => avl.insert(k));
    assert.equal(avl.root!.key, 2);
    assert.equal(avl.rotations, rot);
    assert.ok(steps.some((s) => s.note[0].startsWith(kind)), kind);
  }
});

test("red-black checker", () => {
  const b = (k: number, l: TNode | null = null, r: TNode | null = null): TNode => ({ key: k, left: l, right: r, red: false });
  const R = (k: number, l: TNode | null = null, r: TNode | null = null): TNode => ({ key: k, left: l, right: r, red: true });
  assert.ok(rbValid(checkRb(b(10, R(5, b(3), b(7)), b(15)))));
  assert.deepEqual(checkRb(b(10, R(5, R(3)), b(15))).redRed, [5]);
  assert.deepEqual(checkRb(b(10, b(5, b(3)), null)).unequal.sort(), [10, 5]);
  assert.equal(checkRb(R(1)).rootBlack, false);
});

test("heaps: insert, extract, build and heapsort", () => {
  for (const max of [true, false]) {
    let h = [0];
    const items = randomArray(60, max ? 3 : 4);
    for (const x of items) {
      h = heapInsert(h, x, max).at(-1)!.a;
      assert.ok(isHeap(h, h.length - 1, max));
    }
    const out: number[] = [];
    while (h.length > 1) {
      out.push(h[1]);
      h = heapExtract(h, max).at(-1)!.a;
      assert.ok(isHeap(h, h.length - 1, max));
    }
    assert.deepEqual(out, [...items].sort((a, b) => (max ? b - a : a - b)));
    const built = buildHeap(items, max).at(-1)!;
    assert.ok(isHeap(built.a, items.length, max));
  }
  const xs = randomArray(40, 9);
  assert.deepEqual(heapSort(xs).at(-1)!.a.slice(1), [...xs].sort((a, b) => a - b));
});
