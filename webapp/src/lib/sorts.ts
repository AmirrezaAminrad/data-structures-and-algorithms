// Sorting algorithms that record a trace: one frame per elementary operation.
// Bubble / merge / quick follow 03-algorithm-visualizer/src/algorithms.hpp frame for frame.

export interface SortFrame {
  a: number[];
  cmp: number[]; // indices being compared
  sw: number[]; // indices just written / swapped
  pivot: number; // quicksort pivot index, -1 = none
  done: boolean[]; // index holds its final value
  cmps: number; // comparisons so far
  writes: number; // element writes so far
}

export type SortAlgo = "selection" | "insertion" | "bubble" | "merge" | "quick";
export const SORT_ALGOS: SortAlgo[] = ["selection", "insertion", "bubble", "merge", "quick"];

class Rec {
  out: SortFrame[] = [];
  cmps = 0;
  writes = 0;
  done: boolean[];
  a: number[];
  constructor(a: number[]) {
    this.a = a;
    this.done = a.map(() => false);
    this.snap();
  }
  snap(cmp: number[] = [], sw: number[] = [], pivot = -1) {
    this.out.push({ a: [...this.a], cmp, sw, pivot, done: [...this.done], cmps: this.cmps, writes: this.writes });
  }
  less(i: number, j: number, pivot = -1) {
    this.cmps++;
    this.snap([i, j], [], pivot);
  }
  swap(i: number, j: number, pivot = -1) {
    [this.a[i], this.a[j]] = [this.a[j], this.a[i]];
    this.writes += 2;
    this.snap([], [i, j], pivot);
  }
  finish() {
    this.done.fill(true);
    this.snap();
    return this.out;
  }
}

function selection(r: Rec) {
  const a = r.a, n = a.length;
  for (let i = 0; i < n - 1; i++) {
    let min = i;
    for (let j = i + 1; j < n; j++) {
      r.less(j, min);
      if (a[j] < a[min]) min = j;
    }
    if (min !== i) r.swap(i, min);
    r.done[i] = true;
  }
}

// Slides' insertion sort: the key slides left past every larger element (written as adjacent swaps).
function insertion(r: Rec) {
  const a = r.a;
  if (a.length) r.done[0] = true;
  for (let j = 1; j < a.length; j++) {
    let i = j;
    while (i > 0) {
      r.less(i - 1, i);
      if (a[i - 1] <= a[i]) break;
      r.swap(i - 1, i);
      i--;
    }
  }
}

function bubble(r: Rec) {
  const a = r.a;
  for (let end = a.length - 1; end > 0; end--) {
    let swapped = false;
    for (let i = 0; i < end; i++) {
      r.less(i, i + 1);
      if (a[i] > a[i + 1]) {
        r.swap(i, i + 1);
        swapped = true;
      }
    }
    r.done[end] = true;
    if (!swapped) break; // one clean pass: already sorted
  }
}

function merge(r: Rec) {
  const a = r.a, tmp = [...a];
  const rec = (lo: number, hi: number) => {
    if (hi - lo < 2) return;
    const mid = (lo + hi) >> 1;
    rec(lo, mid);
    rec(mid, hi);
    let i = lo, j = mid, k = lo;
    while (i < mid && j < hi) {
      r.less(i, j);
      tmp[k++] = a[i] <= a[j] ? a[i++] : a[j++];
    }
    while (i < mid) tmp[k++] = a[i++];
    while (j < hi) tmp[k++] = a[j++];
    for (let t = lo; t < hi; t++) {
      a[t] = tmp[t];
      r.writes++;
      r.snap([], [t]);
    }
  };
  rec(0, a.length);
}

// Lomuto partition, last element as pivot.
function quick(r: Rec) {
  const a = r.a;
  const rec = (lo: number, hi: number) => {
    if (lo > hi) return;
    if (lo === hi) {
      r.done[lo] = true;
      r.snap();
      return;
    }
    let i = lo;
    for (let j = lo; j < hi; j++) {
      r.less(j, hi, hi);
      if (a[j] < a[hi]) {
        if (i !== j) r.swap(i, j, hi);
        i++;
      }
    }
    if (i !== hi) r.swap(i, hi);
    r.done[i] = true;
    r.snap();
    rec(lo, i - 1);
    rec(i + 1, hi);
  };
  rec(0, a.length - 1);
}

const IMPL: Record<SortAlgo, (r: Rec) => void> = { selection, insertion, bubble, merge, quick };

export function sortTrace(algo: SortAlgo, input: number[]): SortFrame[] {
  const r = new Rec([...input]);
  IMPL[algo](r);
  return r.finish();
}

/** Deterministic pseudo-random array (LCG) so a "shuffle" can be reproduced. */
export function randomArray(n: number, seed: number, max = 99): number[] {
  let s = seed >>> 0 || 1;
  return Array.from({ length: n }, () => {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    return 1 + ((s >>> 8) % max);
  });
}

/* ───────────── searching (slides 13, 14, 36) ───────────── */

export interface SearchFrame {
  lo: number;
  hi: number;
  at: number; // index being examined, -1 when finished
  found: number; // index of the hit, -1 = not (yet) found
  steps: number;
}

export function sequentialSearch(a: number[], x: number): SearchFrame[] {
  const out: SearchFrame[] = [];
  for (let i = 0; i < a.length; i++) {
    out.push({ lo: i, hi: a.length - 1, at: i, found: -1, steps: i + 1 });
    if (a[i] === x) {
      out.push({ lo: i, hi: i, at: -1, found: i, steps: i + 1 });
      return out;
    }
  }
  out.push({ lo: a.length, hi: a.length - 1, at: -1, found: -1, steps: a.length });
  return out;
}

/** The slides' binsearch on a sorted array: compare with the middle, keep one half. */
export function binarySearch(a: number[], x: number): SearchFrame[] {
  const out: SearchFrame[] = [];
  let lo = 0, hi = a.length - 1, steps = 0;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    steps++;
    out.push({ lo, hi, at: mid, found: -1, steps });
    if (a[mid] === x) {
      out.push({ lo: mid, hi: mid, at: -1, found: mid, steps });
      return out;
    }
    if (a[mid] < x) lo = mid + 1;
    else hi = mid - 1;
  }
  out.push({ lo, hi, at: -1, found: -1, steps });
  return out;
}
