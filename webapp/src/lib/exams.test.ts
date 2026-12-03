// The mock midterms: structure (20 points, both languages, slides 1-209) and every key recomputed independently.
import assert from "node:assert/strict";
import { test } from "node:test";
import { EXAMS, RULES, ltrRuns, avlRun, examPoints, huffmanAnswer, insertionPasses, isRight, mergeLevels, normAnswer, tripleLoop, type Mc, type Part, type Question, type Short, type Written } from "./exams.ts";
import { bstFromKeys, bstSearch } from "./bst.ts";
import { huffmanDecode } from "./text.ts";
import type { TNode } from "./trees.ts";

const all = EXAMS.flatMap((e) => [...e.a, ...e.b]) as Question[];
const byId = (id: string) => all.find((q) => q.id === id)!;
const mc = (id: string) => byId(id) as Mc;
const short = (id: string) => byId(id) as Short;
const mono = (id: string) => (byId(id) as Written).model.filter((p): p is { mono: string } => "mono" in p).map((p) => p.mono).join("\n");
const filled = (t: readonly [string, string], where: string) => assert.ok(t[0].trim() && t[1].trim(), where);

test("each exam: 20 points, part A 8 × 0.5, part B schemes add up, 90 minutes", () => {
  for (const e of EXAMS) {
    assert.equal(examPoints(e), 20, e.id);
    assert.equal(e.a.length, 8);
    assert.ok(e.a.every((q) => q.pts === 0.5));
    assert.equal(e.minutes, 90);
    for (const q of e.b) assert.equal(q.scheme.reduce((t, [, p]) => t + p, 0), q.pts, q.id);
  }
});

test("ids and questions are unique; slides cited are within 1-209; every text exists in both languages", () => {
  assert.equal(new Set(all.map((q) => q.id)).size, all.length);
  assert.equal(new Set(all.map((q) => q.q[0])).size, all.length);
  for (const q of all) {
    const nums = q.slides.match(/\d+/g)!.map(Number);
    assert.ok(nums.every((n) => n >= 1 && n <= 209), `${q.id} cites ${q.slides}`);
    filled(q.q, q.id);
    if (q.kind === "mc") {
      assert.equal(new Set(q.options.map((o) => o[0])).size, q.options.length, `${q.id} options distinct`);
      assert.ok(q.answer >= 0 && q.answer < q.options.length);
      q.options.forEach((o) => filled(o, q.id));
      filled(q.why, q.id);
    } else if (q.kind === "short") {
      filled(q.format, q.id);
      filled(q.why, q.id);
    } else {
      q.scheme.forEach(([t]) => filled(t, q.id));
      q.model.forEach((p: Part) => ("t" in p ? filled(p.t, q.id) : "cap" in p ? (filled(p.cap, q.id), assert.ok(p.tree, q.id)) : assert.ok(p.mono, q.id)));
    }
  }
  // the right option sits in different places, not always first
  assert.ok(new Set(all.filter((q): q is Mc => q.kind === "mc").map((q) => q.answer)).size >= 3);
});

test("short answers: Persian digits, the Persian comma, spaces and brackets are accepted", () => {
  assert.equal(normAnswer("۵۰، ۴۵ , [23]"), "50,45,23");
  assert.equal(normAnswer("٣ ,  ٥"), "3,5");
  assert.ok(isRight(short("1a4"), "۴، ۲"));
  assert.ok(!isRight(short("1a4"), "2, 4"));
});

test("part A keys, recomputed independently", () => {
  assert.equal(short("1a2").answer, String((10 * 11) / 2));
  // stack
  const st: number[] = [];
  st.push(4), st.push(7), st.pop(), st.push(2), st.push(9), st.pop();
  assert.ok(isRight(short("1a4"), st.join(",")));
  assert.equal(short("1a5").answer, String(10 + 1));
  assert.deepEqual(mc("1a6").options[mc("1a6").answer][0], `${Math.floor(13 / 2)} and ${2 * 9}`);
  assert.ok(isRight(short("1a7"), "50,45,23,35,21,22,4,19,27"));
  const G = [1, 2];
  while (G.length < 5) G.push(G.at(-1)! + G.at(-2)! + 1);
  assert.equal(mc("1a8").options[mc("1a8").answer][0], String(G[4]));
  assert.equal(mc("1a3").options[mc("1a3").answer][0], "Θ(n² log n)"); // 4 = 2²
  assert.equal(short("2a2").answer, String(Math.floor(Math.log2(100))));
  assert.equal(mc("2a3").options[mc("2a3").answer][0], "Θ(n³)"); // 8 > 2²
  // circular queue per slide 105
  let head = 5, tail = 5;
  const size = 6, enq = () => (tail = tail === size ? 1 : tail + 1), deq = () => (head = head === size ? 1 : head + 1);
  enq(), enq(), enq(), deq(), deq();
  assert.ok(isRight(short("2a4"), `${head},${tail}`));
  assert.equal(short("2a5").answer, String(2 ** 5 - 1));
  assert.equal(mc("2a6").options[mc("2a6").answer][0].replace(/ /g, ""), "DEBFCA");
  assert.ok(isRight(short("2a7"), "9,4,5,1,3,2"));
  assert.equal(mc("2a8").options[mc("2a8").answer][0], avlRun([3, 1, 2]).rots[0].kind);
  assert.equal(short("3a2").answer, "90");
  assert.equal(tripleLoop(8), 4 * (1 + 2 + 3) + 3 * (4 + 5 + 6 + 7));
  assert.equal(mc("3a3").options[mc("3a3").answer][0], "Θ(log n)");
  assert.equal(short("3a5").answer, String(Math.floor(Math.log2(100)) + 1));
  assert.ok(isRight(short("3a6"), "52,17,9,33,80,61"));
  // brute force: every ordering of 1..7 in A[1..7] that is a min heap
  const perms = (a: number[]): number[][] => (a.length <= 1 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])));
  const heaps = perms([1, 2, 3, 4, 5, 6, 7]).filter((p) => p.every((v, i) => i === 0 || p[(i - 1) >> 1] < v)).length;
  assert.equal(short("3a7").answer, String(heaps));
});

const sorted = (t: TNode | null) => {
  const out: number[] = [];
  const walk = (n: TNode | null): void => void (n && (walk(n.left), out.push(n.key as number), walk(n.right)));
  walk(t);
  return out;
};
const avlOk = (t: TNode | null): number => {
  if (!t) return 0;
  const l = avlOk(t.left), r = avlOk(t.right);
  assert.ok(Math.abs(l - r) <= 1, `unbalanced at ${t.key}`);
  return 1 + Math.max(l, r);
};

test("part B model answers, recomputed independently", () => {
  // insertion sort: shifts = inversions, last pass sorted
  const inp = [7, 4, 9, 2, 6, 1], r = insertionPasses(inp);
  const inv = inp.flatMap((x, i) => inp.slice(i + 1).filter((y) => y < x)).length;
  assert.equal(r.shifts, inv);
  assert.deepEqual(r.passes.at(-1), [...inp].sort((a, b) => a - b));
  assert.match(mono("1b3"), /postorder: G D B H I E F C A\nheight: 4/);
  assert.match(mono("1b5"), /A = 60, 40, 50, 10, 30, 15, 35\nafter deleting the root: 50, 40, 35, 10, 30, 15/);
  // merge sort: 7 merges in 3 levels
  const lv = mergeLevels([38, 16, 27, 5, 43, 9, 21, 12]);
  assert.equal(lv.flat().length, 4 + 2 + 1);
  assert.deepEqual(lv.at(-1)![0], [5, 9, 12, 16, 21, 27, 38, 43]);
  assert.match(mono("2b3"), /preorder: {4}A B D H I E C F G\nlevel order: A B C D E F G H I/);
  assert.deepEqual(bstSearch(bstFromKeys([45, 25, 65, 15, 35, 55, 75, 30, 40, 60]), 40).path, [45, 25, 35, 40]);
  assert.match(mono("2b4"), /inorder: 25, 30, 35, 40, 45, 55, 60, 75/);
  assert.match(mono("2b5"), /BuildMaxheap: {2}15, 12, 10, 3, 5, 7, 8, 1\nafter i = 8: {3}12, 5, 10, 3, 1, 7, 8, 15\nafter i = 7: {3}10, 5, 8, 3, 1, 7, 12, 15/);
  // Strassen equals the ordinary product
  assert.match(mono("3b2"), /= 2 .* = 5\n.* = 3 .* = 10/);
  for (let n = 1; n < 10000; n++) assert.ok(5 * n * n <= 5 * n * n + 20 * n + 100 && 5 * n * n + 20 * n + 100 <= 125 * n * n);
  assert.match(mono("3b3"), /preorder: {2}- \* \+ A B C \/ D - E F\npostorder: A B \+ C \* D E F - \/ -/);
  assert.match(mono("3b4"), /Tree Sort \(inorder\): 33, 40, 45, 50, 55, 70/);
  assert.match(mono("3b5"), /delete 60: {2}50, 30, 40, 5, 20, 35, 10\ndelete 50: {2}40, 30, 35, 5, 20, 10\ninsert 55: {2}55, 30, 40, 5, 20, 10, 35/);
});

test("AVL questions: rotations as slide 179 names them, final trees balanced", () => {
  for (const [seq, kinds] of [
    [[30, 20, 10, 40, 50, 45, 47], ["RR", "LL", "LL", "LR"]],
    [[50, 40, 45, 60, 70, 65, 55], ["LR", "LL", "LL"]],
    [[10, 30, 20, 40, 50, 35, 33], ["RL", "LL", "RL"]],
  ] as [number[], string[]][]) {
    const r = avlRun(seq);
    assert.deepEqual(r.rots.map((x) => x.kind), kinds);
    avlOk(r.root);
    assert.deepEqual(sorted(r.root), [...seq].sort((a, b) => a - b));
  }
});

test("Huffman questions: no ties anywhere, so the codes are unique; encodings decode back", () => {
  for (const t of [
    [["a", 5], ["b", 9], ["c", 12], ["d", 13], ["e", 16], ["f", 45]],
    [["a", 3], ["b", 8], ["c", 6], ["d", 15], ["e", 21], ["f", 2]],
    [["e", 30], ["r", 16], ["a", 12], ["s", 7], ["n", 4], ["t", 2]],
  ] as [string, number][][]) {
    const pool = t.map(([, w]) => w);
    while (pool.length > 1) {
      pool.sort((a, b) => a - b);
      assert.ok(pool[0] !== pool[1] && (pool.length === 2 || pool[1] !== pool[2]), `tie in ${t}`);
      pool.push(pool.shift()! + pool.shift()!);
    }
  }
  const h1 = huffmanAnswer([["a", 5], ["b", 9], ["c", 12], ["d", 13], ["e", 16], ["f", 45]]);
  assert.equal(h1.bits, 224);
  assert.match(mono("1b7"), /face = 01100100111/);
  const h2 = huffmanAnswer([["a", 3], ["b", 8], ["c", 6], ["d", 15], ["e", 21], ["f", 2]]);
  const bits2 = (byId("2b7") as Written).q[0].match(/[01]{6,}/)![0];
  assert.equal(huffmanDecode(bits2, h2.codes), "fade");
  assert.match(mono("3b7"), /rest = 100111111100/);
});

test("Persian text: every formula run kept left-to-right has balanced brackets", () => {
  const fa: string[] = RULES.map((r) => r[1]);
  for (const q of all) {
    fa.push(q.q[1]);
    if (q.kind !== "written") fa.push(q.why[1]);
    if (q.kind === "mc") q.options.forEach((o) => fa.push(o[1]));
    if (q.kind === "written") {
      q.model.forEach((p) => ("t" in p ? fa.push(p.t[1]) : "cap" in p && fa.push(p.cap[1])));
      q.scheme.forEach(([t]) => fa.push(t[1]));
    }
  }
  const bal = (r: string) => [...r].reduce((d, c) => (d < 0 ? d : d + ("([⌊".includes(c) ? 1 : ")]⌋".includes(c) ? -1 : 0)), 0) === 0;
  for (const t of fa) for (const [a, b] of ltrRuns(t)) assert.ok(bal(t.slice(a, b)), `${t.slice(a, b)} in ${t.slice(0, 60)}`);
  const ex = "درخت عبارت (A + B) * C − D / (E − F) را رسم کنید (با ریشهٔ B).";
  assert.deepEqual(ltrRuns(ex).map(([a, b]) => ex.slice(a, b)), ["(A + B) * C − D / (E − F)", "B"]);
});
