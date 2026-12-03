// Array-backed binary heaps (slides 157-177), 1-based like the slides: parent i/2, children 2i and 2i+1.
// Index 0 of every array is unused.

export interface HeapFrame {
  a: number[]; // a[0] unused
  hl: number[]; // indices being compared / swapped
  swap: boolean; // hl was just swapped
  size: number; // heap part is a[1..size]; heapsort parks sorted items after it
  note: [string, string];
}

type Better = (x: number, y: number) => boolean;
const better = (max: boolean): Better => (max ? (x, y) => x > y : (x, y) => x < y);

class Rec {
  out: HeapFrame[] = [];
  a: number[];
  size: number;
  b: Better;
  constructor(a: number[], size: number, max: boolean) {
    this.a = a;
    this.size = size;
    this.b = better(max);
  }
  snap(hl: number[], swap: boolean, note: [string, string]) {
    this.out.push({ a: [...this.a], hl, swap, size: this.size, note });
  }
  swap(i: number, j: number) {
    [this.a[i], this.a[j]] = [this.a[j], this.a[i]];
    this.snap([i, j], true, [`swap ${this.a[j]} and ${this.a[i]}`, `جابه‌جایی ${this.a[j]} و ${this.a[i]}`]);
  }
  up(i: number) {
    while (i > 1) {
      const p = i >> 1;
      this.snap([i, p], false, [`compare ${this.a[i]} with its parent ${this.a[p]}`, `مقایسهٔ ${this.a[i]} با والدش ${this.a[p]}`]);
      if (!this.b(this.a[i], this.a[p])) break;
      this.swap(i, p);
      i = p;
    }
  }
  down(i: number) {
    for (;;) {
      const l = 2 * i, r = l + 1;
      let m = i;
      if (l <= this.size && this.b(this.a[l], this.a[m])) m = l;
      if (r <= this.size && this.b(this.a[r], this.a[m])) m = r;
      if (l <= this.size) this.snap([i, l, r].filter((k) => k <= this.size), false, [`compare ${this.a[i]} with its children`, `مقایسهٔ ${this.a[i]} با فرزندانش`]);
      if (m === i) return;
      this.swap(i, m);
      i = m;
    }
  }
}

export function heapInsert(heap: number[], x: number, max = true): HeapFrame[] {
  const r = new Rec([...heap, x], heap.length, max);
  r.snap([r.size], false, [`place ${x} in the next free slot [${r.size}]`, `${x} در اولین خانهٔ خالی [${r.size}] قرار می‌گیرد`]);
  r.up(r.size);
  r.snap([], false, [`${x} inserted`, `${x} درج شد`]);
  return r.out;
}

export function heapExtract(heap: number[], max = true): HeapFrame[] {
  const n = heap.length - 1;
  if (n < 1) return [];
  const r = new Rec([...heap], n, max);
  const top = r.a[1];
  r.snap([1, n], false, [`remove the root ${top}; the last item ${r.a[n]} moves to the root`, `ریشهٔ ${top} برداشته می‌شود؛ آخرین عنصر ${r.a[n]} به ریشه می‌رود`]);
  r.a[1] = r.a[n];
  r.a.pop();
  r.size = n - 1;
  if (r.size) r.down(1);
  r.snap([], false, [`${top} removed`, `${top} حذف شد`]);
  return r.out;
}

/** Bottom-up build (Floyd): sift down every internal node from n/2 to 1, O(n) in total. */
export function buildHeap(items: number[], max = true): HeapFrame[] {
  const r = new Rec([0, ...items], items.length, max);
  r.snap([], false, ["start from the array as given", "شروع از آرایهٔ داده‌شده"]);
  for (let i = r.size >> 1; i >= 1; i--) r.down(i);
  r.snap([], false, ["every parent now beats its children: a heap", "اکنون هر والد از فرزندانش بهتر است: یک هرم"]);
  return r.out;
}

/** Heapsort: build a max-heap, then repeatedly swap the root to the end and shrink the heap. */
export function heapSort(items: number[]): HeapFrame[] {
  const out = buildHeap(items, true);
  const r = new Rec([...out.at(-1)!.a], items.length, true);
  while (r.size > 1) {
    r.swap(1, r.size);
    r.size--;
    r.snap([r.size + 1], false, [`${r.a[r.size + 1]} is in its final place`, `${r.a[r.size + 1]} در جای نهایی است`]);
    r.down(1);
  }
  r.size = 0;
  r.snap([], false, ["sorted", "مرتب شد"]);
  return [...out, ...r.out];
}

export function isHeap(a: number[], size: number, max = true): boolean {
  const b = better(max);
  for (let i = 2; i <= size; i++) if (b(a[i], a[i >> 1])) return false;
  return true;
}
