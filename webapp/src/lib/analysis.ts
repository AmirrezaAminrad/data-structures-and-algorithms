// Step counting (slides 27-32), the master theorem (slides 93-96) and the other worked analyses of chapters 1 and 3.

export interface LoopExample {
  id: string;
  code: string;
  count: (n: number) => number; // actually runs the loops
  formula: (n: number) => number; // closed form from the analysis
  formulaText: string;
  order: string;
}

export const LOOPS: LoopExample[] = [
  {
    id: "nested",
    code: "for (i = 1; i <= n; i++)\n  for (j = 1; j <= n; j++)\n    x = x + 1;",
    count: (n) => {
      let x = 0;
      for (let i = 1; i <= n; i++) for (let j = 1; j <= n; j++) x++;
      return x;
    },
    formula: (n) => n * n,
    formulaText: "n · n",
    order: "Θ(n²)",
  },
  {
    id: "triangle",
    code: "for (j = 1; j <= n; j++)\n  for (i = 1; i <= j; i++)\n    x = x + 1;",
    count: (n) => {
      let x = 0;
      for (let j = 1; j <= n; j++) for (let i = 1; i <= j; i++) x++;
      return x;
    },
    formula: (n) => (n * (n + 1)) / 2,
    formulaText: "1 + 2 + … + n = n(n+1)/2",
    order: "Θ(n²)",
  },
  {
    id: "halving",
    code: "i = n;\nwhile (i > 1) {\n  x = x + 1;\n  i = i / 2;\n}",
    count: (n) => {
      let x = 0;
      for (let i = n; i > 1; i = Math.floor(i / 2)) x++;
      return x;
    },
    formula: (n) => (n < 1 ? 0 : Math.floor(Math.log2(n))),
    formulaText: "⌊log₂ n⌋",
    order: "Θ(log n)",
  },
  {
    id: "matrix",
    code: "for (i = 0; i < n; i++)\n  for (j = 0; j < n; j++)\n    for (k = 0; k < n; k++)\n      c[i][j] += a[i][k] * b[k][j];",
    count: (n) => {
      let x = 0;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) x++;
      return x;
    },
    formula: (n) => n ** 3,
    formulaText: "n³",
    order: "Θ(n³)",
  },
  {
    id: "exchange",
    code: "for (i = 0; i < n - 1; i++)\n  for (j = i + 1; j < n; j++)\n    if (S[j] < S[i]) swap(S[i], S[j]);",
    count: (n) => {
      let x = 0;
      for (let i = 0; i < n - 1; i++) for (let j = i + 1; j < n; j++) x++;
      return x;
    },
    formula: (n) => Math.max(0, (n * (n - 1)) / 2),
    formulaText: "(n−1) + … + 1 = n(n−1)/2",
    order: "Θ(n²)",
  },
];

/* ───────────── master theorem: T(n) = a·T(n/b) + n^k ───────────── */

export interface MasterResult {
  crit: number; // log_b a
  kase: 1 | 2 | 3;
  theta: string;
  growth: (n: number) => number;
}

const fmt = (x: number) => (Number.isInteger(x) ? String(x) : x.toFixed(3).replace(/0+$/, ""));
const pow = (e: number) => (e === 0 ? "1" : e === 1 ? "n" : `n^${fmt(e)}`);

export function master(a: number, b: number, k: number): MasterResult {
  const crit = Math.log(a) / Math.log(b);
  const eq = Math.abs(crit - k) < 1e-9;
  if (eq) return { crit, kase: 2, theta: `Θ(${pow(k)} log n)`.replace("Θ(1 log n)", "Θ(log n)"), growth: (n) => n ** k * Math.log2(n) };
  if (k < crit) return { crit, kase: 1, theta: `Θ(${pow(crit)})`, growth: (n) => n ** crit };
  return { crit, kase: 3, theta: `Θ(${pow(k)})`, growth: (n) => n ** k };
}

/** T(b^j) evaluated exactly from the recurrence with T(1) = 1. */
export function unroll(a: number, b: number, k: number, levels: number): { n: number; t: number }[] {
  const out = [{ n: 1, t: 1 }];
  for (let j = 1; j <= levels; j++) {
    const n = b ** j;
    out.push({ n, t: a * out[j - 1].t + n ** k });
  }
  return out;
}

/* ───────────── the hiring problem (slides 54-56) ───────────── */

/** HIRE-ASSISTANT: interview candidates in order, hire whenever one beats the best so far. Returns who was hired. */
export function hires(quality: number[]): number[] {
  const out: number[] = [];
  let best = -Infinity; // candidate 0: a least-qualified dummy
  quality.forEach((q, i) => q > best && (best = q, out.push(i)));
  return out;
}

/** H_n = 1 + 1/2 + … + 1/n: the expected number of hires when candidates arrive in random order. */
export const harmonic = (n: number) => Array.from({ length: n }, (_, i) => 1 / (i + 1)).reduce((a, b) => a + b, 0);

/* ───────────── large-integer multiplication (slides 86-91) ───────────── */

const digits = (x: bigint) => (x < 0n ? -x : x).toString().length;

/**
 * prod(u, v) from the slides: split both numbers at m = ⌊n/2⌋ digits, u = x·10^m + y, v = w·10^m + z.
 * Four sub-products give T(n) = 4T(n/2) + cn = Θ(n²); reusing (x + y)(w + z) − xw − yz for the middle term
 * needs only three: T(n) = 3T(n/2) + cn = Θ(n^1.58). `mults` counts the one-digit products at the leaves.
 */
export function bigMul(u: bigint, v: bigint, three: boolean): { product: bigint; mults: number } {
  if (u === 0n || v === 0n) return { product: 0n, mults: 0 };
  const n = Math.max(digits(u), digits(v));
  if (n <= 1) return { product: u * v, mults: 1 };
  const p = 10n ** BigInt(Math.floor(n / 2));
  const x = u / p, y = u % p, w = v / p, z = v % p;
  const xw = bigMul(x, w, three), yz = bigMul(y, z, three);
  const mid = three
    ? (() => { const r = bigMul(x + y, w + z, three); return { product: r.product - xw.product - yz.product, mults: r.mults }; })()
    : (() => { const a = bigMul(x, z, three), b = bigMul(w, y, three); return { product: a.product + b.product, mults: a.mults + b.mults }; })();
  return { product: xw.product * p * p + mid.product * p + yz.product, mults: xw.mults + yz.mults + mid.mults };
}

/* ───────────── Strassen's seven products on one 2×2 split (slides 82-84) ───────────── */

export type M2 = [number, number, number, number]; // [a00, a01, a10, a11]

export function strassen2([a00, a01, a10, a11]: M2, [b00, b01, b10, b11]: M2): { m: number[]; c: M2 } {
  const m = [
    (a00 + a11) * (b00 + b11),
    (a10 + a11) * b00,
    a00 * (b01 - b11),
    a11 * (b10 - b00),
    (a00 + a01) * b11,
    (a10 - a00) * (b00 + b01),
    (a01 - a11) * (b10 + b11),
  ];
  const [m1, m2, m3, m4, m5, m6, m7] = m;
  return { m, c: [m1 + m4 - m5 + m7, m3 + m5, m2 + m4, m1 + m3 - m2 + m6] };
}

/** Growth functions for the asymptotic-notation chart (slide 40). */
export const GROWTH: { name: string; f: (n: number) => number; color: string }[] = [
  { name: "log n", f: (n) => Math.log2(n), color: "#34d399" },
  { name: "n", f: (n) => n, color: "#22d3ee" },
  { name: "n log n", f: (n) => n * Math.log2(n), color: "#a78bfa" },
  { name: "n²", f: (n) => n * n, color: "#fbbf24" },
  { name: "n³", f: (n) => n ** 3, color: "#fb923c" },
  { name: "2ⁿ", f: (n) => 2 ** n, color: "#fb7185" },
];
