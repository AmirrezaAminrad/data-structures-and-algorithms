// Graphs, analysis, Hanoi and the project algorithms.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { LOOPS, bigMul, harmonic, hires, master, strassen2, unroll } from "./analysis.ts";
import { Bloom, fpTheory, measureFp } from "./bloom.ts";
import { FREE, MUD, WALL, bfs, dfs, kruskal, pathCost, pathTrace, primWeight, type Graph, type Grid } from "./graph.ts";
import { hanoiBinary, hanoiRecursive, hanoiStack, pegsAfter } from "./hanoi.ts";
import { loadRoad, route } from "./route.ts";
import { Dictionary, editTable, huffman, huffmanDecode, huffmanFromWeights, levenshteinBounded, suggest, treeCodes } from "./text.ts";

const root = new URL("../../../", import.meta.url);

test("loop step counts equal their closed forms", () => {
  for (const l of LOOPS) for (const n of [0, 1, 2, 7, 16, 33]) assert.equal(l.count(n), l.formula(n), `${l.id} n=${n}`);
});

test("master theorem: three cases, checked against the unrolled recurrence", () => {
  assert.equal(master(2, 2, 1).theta, "Θ(n log n)"); // merge sort
  assert.equal(master(7, 2, 2).kase, 1); // Strassen
  assert.equal(master(1, 2, 0).theta, "Θ(log n)"); // binary search
  assert.equal(master(3, 3, 2).kase, 3);
  for (const [a, b, k] of [[2, 2, 1], [7, 2, 2], [4, 2, 1], [1, 2, 0], [3, 2, 2]]) {
    const m = master(a, b, k), r = unroll(a, b, k, 14);
    const ratio = (j: number) => r[j].t / m.growth(r[j].n);
    // T(n)/f(n) settles to a constant: the last two ratios differ by < 15%
    assert.ok(Math.abs(ratio(14) / ratio(13) - 1) < 0.15, `${a},${b},${k}`);
  }
});

const H: Graph = { n: 8, pos: [], edges: [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6], [3, 7], [4, 7], [5, 7], [6, 7]] };

test("BFS and DFS on the textbook graph", () => {
  assert.deepEqual(bfs(H, 0).at(-1)!.order, [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(dfs(H, 0).at(-1)!.order, [0, 1, 3, 7, 4, 5, 2, 6]);
  assert.equal(bfs(H, 0).at(-1)!.tree.length, 7); // spanning tree
});

test("BFS and DFS reproduce slides 230-233", () => {
  // r s t u v w x y z, undirected
  const B: Graph = { n: 9, pos: [], edges: [[0, 1], [0, 2], [0, 5], [1, 3], [1, 4], [2, 3], [3, 7], [4, 5], [4, 7], [5, 6], [5, 8], [6, 7], [6, 8]] };
  assert.deepEqual(bfs(B, 1).at(-1)!.order.map((v) => "rstuvwxyz"[v]).join(""), "sruvtwyxz");
  // u v w x y z, directed, with z's self-loop
  const D: Graph = { n: 6, pos: [], directed: true, edges: [[0, 1], [0, 3], [1, 4], [2, 4], [2, 5], [3, 1], [4, 3], [5, 5]] };
  assert.deepEqual(bfs(B, 1).at(-1)!.tree.map(([u, v]) => "rstuvwxyz"[u] + "rstuvwxyz"[v]), ["sr", "su", "sv", "rt", "rw", "uy", "wx", "wz"]); // the shaded edges of slide 231
  const end = dfs(D, 0).at(-1)!;
  assert.deepEqual(end.time!.map(([d, f]) => `${d}/${f}`), ["1/8", "2/7", "9/12", "4/5", "3/6", "10/11"]);
});

const grid = (rows: string[]): Grid => {
  const g: Grid = { cols: rows[0].length, rows: rows.length, cells: [], start: -1, target: -1 };
  rows.join("").split("").forEach((c, i) => {
    g.cells.push(c === "#" ? WALL : c === "m" ? MUD : FREE);
    if (c === "S") g.start = i;
    if (c === "T") g.target = i;
  });
  return g;
};

test("grid search: Dijkstra and A* agree on cost and route around mud; BFS is shortest in steps", () => {
  const g = grid(["S.m.T", ".#m#.", "....."]);
  const cost = (a: "dijkstra" | "astar" | "bfs") => {
    const done = pathTrace(a, g).at(-1)!;
    return done.t === "done" && done.path ? pathCost(g, done.path) : NaN;
  };
  assert.equal(cost("dijkstra"), 8);
  assert.equal(cost("astar"), 8);
  assert.equal(cost("bfs"), 8); // BFS's 4-step route crosses mud: 1 + 5 + 1 + 1
  const blocked = grid(["S#T"]);
  assert.deepEqual(pathTrace("bfs", blocked).at(-1), { t: "done", path: null });
  // A* never settles more cells than Dijkstra on an open grid
  const open = grid(["S.........", "..........", "..........", ".........T"]);
  const visits = (a: "dijkstra" | "astar") => pathTrace(a, open).filter((e) => e.t === "visit").length;
  assert.ok(visits("astar") < visits("dijkstra"));
});

test("Kruskal's MST weight equals Prim's", () => {
  const W: Graph = { n: 6, pos: [], edges: [[0, 1, 4], [0, 2, 3], [1, 2, 1], [1, 3, 2], [2, 3, 4], [3, 4, 2], [4, 5, 6], [3, 5, 5], [2, 4, 7]] };
  const k = kruskal(W);
  assert.equal(k.weight, primWeight(W));
  assert.equal(k.frames.at(-1)!.taken.length, W.n - 1);
});

test("Hanoi: three strategies produce the same legal 2^n − 1 moves", () => {
  for (let n = 0; n <= 10; n++) {
    const r = hanoiRecursive(n);
    assert.equal(r.length, 2 ** n - 1);
    assert.deepEqual(hanoiStack(n), r);
    assert.deepEqual(hanoiBinary(n), r);
    assert.deepEqual(pegsAfter(n, r, r.length)[2], Array.from({ length: n }, (_, i) => n - i));
  }
});

test("edit distance: table, script and the bounded version agree", () => {
  const { d, ops } = editTable("kitten", "sitting");
  assert.equal(d[6][7], 3);
  assert.equal(ops.filter((o) => o.op !== "keep").length, 3);
  for (const [a, b] of [["", "abc"], ["flaw", "lawn"], ["intention", "execution"], ["same", "same"]]) {
    const full = editTable(a, b).d[a.length][b.length];
    assert.equal(levenshteinBounded(a, b, 10), full);
    assert.equal(levenshteinBounded(a, b, 1), Math.min(full, 2));
  }
});

test("autocomplete over the real 10k word list (same file as project 08)", () => {
  const d = Dictionary.fromText(readFileSync(new URL("08-autocomplete-spellcheck/data/google-10000-english-usa.txt", root), "utf8"));
  assert.equal(d.words.length, 9989); // 10,000 lines minus 11 duplicates, as in the C++ test
  assert.equal(suggest(d, "the").status, "correct");
  assert.equal(suggest(d, "hel").items[0], "help");
  // like the C++ test: the intended word is among the top 3 ("wrold" ranks "would" first: both are 2 edits away)
  for (const [typo, want] of [["teh", "the"], ["wrold", "world"], ["recieve", "receive"]]) assert.ok(suggest(d, typo).corrections.some((c) => c.w === want), typo);
  assert.equal(suggest(d, "teh").corrections[0].w, "the");
  assert.equal(suggest(d, "qzxjv").status, "unknown");
});

test("Huffman: prefix-free, Kraft equality, round trip, never worse than 8 bits/char", () => {
  for (const s of ["abracadabra", "aaaa", "x", "the quick brown fox jumps over the lazy dog"]) {
    const h = huffman(s);
    const codes = [...h.codes.values()];
    for (const a of codes) for (const b of codes) if (a !== b) assert.ok(!b.startsWith(a), `${a} prefixes ${b}`);
    if (codes.length > 1) assert.equal(codes.reduce((t, c) => t + 2 ** -c.length, 0), 1);
    const bits = [...s].map((c) => h.codes.get(c)).join("");
    assert.equal(bits.length, h.bits);
    assert.equal(huffmanDecode(bits, h.codes), s);
    assert.ok(h.bits <= 8 * s.length);
  }
});

test("Huffman from the slides' weight tables: tree-path codes (slides 203-206)", () => {
  const codes = (w: [string, number][]) => Object.fromEntries(treeCodes(huffmanFromWeights(w).root));
  // slide 206: Fibonacci weights give a fully skewed tree
  assert.deepEqual(codes([["a", 1], ["b", 1], ["c", 2], ["d", 3], ["e", 5], ["f", 8], ["g", 13], ["h", 21]]),
    { a: "1111110", b: "1111111", c: "111110", d: "11110", e: "1110", f: "110", g: "10", h: "0" });
  // slides 203-204
  assert.deepEqual(codes([["a", 16], ["b", 5], ["c", 12], ["d", 17], ["e", 10], ["f", 25]]),
    { a: "00", d: "01", f: "10", c: "110", b: "1110", e: "1111" });
  // slide 205: AABAABAACAABAACACABA takes 27 bits
  const h = huffmanFromWeights([["A", 13], ["B", 4], ["C", 3]]);
  assert.deepEqual(Object.fromEntries(treeCodes(h.root)), { A: "1", B: "01", C: "00" });
  assert.equal(h.bits, 27);
});

test("hiring problem: hires are the running maxima; their mean over random orders is H_n", () => {
  assert.deepEqual(hires([1, 2, 3, 4]), [0, 1, 2, 3]);
  assert.deepEqual(hires([4, 3, 2, 1]), [0]);
  assert.deepEqual(hires([2, 1, 4, 3, 5]), [0, 2, 4]);
  let seed = 7, total = 0;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let t = 0; t < 4000; t++) total += hires(Array.from({ length: 20 }, rnd)).length;
  assert.ok(Math.abs(total / 4000 - harmonic(20)) < 0.1, `${total / 4000} vs ${harmonic(20)}`);
});

test("large-integer multiplication: exact product; 4 sub-products cost n², 3 cost n^log2(3)", () => {
  assert.deepEqual(bigMul(567832n, 9423723n, false).product, 567832n * 9423723n); // slide 88
  for (const three of [false, true])
    for (const [u, v] of [[0n, 5n], [7n, 8n], [12345n, 678n], [99999999n, 99999999n], [10n ** 30n + 7n, 3n ** 40n]])
      assert.equal(bigMul(u, v, three).product, u * v, `${u}*${v}`);
  // all nines is the worst case for three products: x + y carries into an extra digit
  const nines = (n: number) => BigInt("9".repeat(n));
  assert.equal(bigMul(nines(64), nines(64), false).mults, 64 * 64);
  const three = (n: number) => bigMul(nines(n), nines(n), true).mults;
  assert.ok(three(64) < (64 * 64) / 2);
  assert.ok(Math.abs(three(64) / three(32) - 3) < 0.15, "doubling n triples the work");
});

test("Strassen's seven products equal the ordinary 2×2 product (slide 81)", () => {
  assert.deepEqual(strassen2([1, 2, 3, 4], [2, 0, 1, 2]).c, [4, 4, 10, 8]);
  for (let s = 1; s < 50; s++) {
    const A = [s % 7 - 3, s % 5, -(s % 3), s % 11] as [number, number, number, number];
    const B = [s % 4, -(s % 6), s % 9 - 4, s % 2] as [number, number, number, number];
    const want = [A[0] * B[0] + A[1] * B[2], A[0] * B[1] + A[1] * B[3], A[2] * B[0] + A[3] * B[2], A[2] * B[1] + A[3] * B[3]];
    assert.deepEqual(strassen2(A, B).c, want);
  }
});

test("Bloom filter: no false negatives; measured FP rate tracks the formula", () => {
  const b = new Bloom(2000, 5);
  for (let i = 0; i < 200; i++) b.add(`w${i}`);
  for (let i = 0; i < 200; i++) assert.ok(b.has(`w${i}`));
  const m = 4000, n = 400, k = 7, got = measureFp(m, k, n, 20000), want = fpTheory(m, n, k);
  assert.ok(Math.abs(got - want) < 0.5 * want + 0.002, `measured ${got} vs theory ${want}`);
});

test("route planner: A* finds Dijkstra's optimum with fewer expansions (Cologne extract from project 07)", () => {
  const g = loadRoad(JSON.parse(readFileSync(new URL("07-route-planner/data/cologne_center_road_network.json", root), "utf8")));
  const N = g.lat.length;
  let fewer = 0;
  for (let i = 0; i < 12; i++) {
    const s = (i * 7919) % N, t = (i * 104729 + 13) % N;
    const d = route(g, s, t, false), a = route(g, s, t, true);
    assert.ok(Math.abs(d.meters - a.meters) < 1e-6, "same optimal cost");
    if (a.expanded.length <= d.expanded.length) fewer++;
  }
  assert.equal(fewer, 12);
});
