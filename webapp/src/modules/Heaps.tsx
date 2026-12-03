import { useMemo, useState } from "react";
import { Button, Callout, ModuleHeader, Panel, Section, Segmented } from "../components/ui";
import { ArrayBars, Cells, KeyInput, NumList, PlayerBar, TreeSvg, usePlayer } from "../components/viz";
import { buildHeap, heapExtract, heapInsert, heapSort, type HeapFrame } from "../lib/heap";
import { useLang } from "../lib/i18n";
import { C, getModule } from "../lib/theme";
import type { TNode } from "../lib/trees";

/** View a[1..size] as the complete binary tree it encodes; `idx` maps each node back to its array index. */
function heapTree(a: number[], size: number): { root: TNode | null; idx: Map<TNode, number> } {
  const idx = new Map<TNode, number>();
  const mk = (i: number): TNode | null => {
    if (i > size) return null;
    const n: TNode = { key: a[i], left: mk(2 * i), right: mk(2 * i + 1) };
    idx.set(n, i);
    return n;
  };
  return { root: mk(1), idx };
}

function HeapLab() {
  const { L, tx } = useLang();
  const mod = getModule("heaps");
  const [max, setMax] = useState(true);
  const [heap, setHeap] = useState<number[]>(() => buildHeap([45, 35, 23, 27, 21, 22, 4, 19], true).at(-1)!.a); // slide 165's max heap
  const [frames, setFrames] = useState<HeapFrame[]>(() => [{ a: heap, hl: [], swap: false, size: heap.length - 1, note: ["the max heap of slide 165: insert 42 to replay slides 165-166", "هرم بیشینهٔ اسلاید ۱۶۵: برای تکرار اسلایدهای ۱۶۵ و ۱۶۶، عدد ۴۲ را درج کنید"] }]);
  const p = usePlayer(frames, 2);
  const f = p.f;
  const tree = heapTree(f.a, f.size);
  const [hot, setHot] = useState<number | null>(null); // hovered array index, shared by both views
  const tone = (i: number) => (f.hl.includes(i) ? (f.swap ? C.swap : C.compare) : i === hot ? mod.hex : undefined);
  const run = (fr: HeapFrame[]) => {
    if (!fr.length) return;
    setFrames(fr);
    setHeap(fr.at(-1)!.a);
  };
  const flip = (m: boolean) => {
    setMax(m);
    run(buildHeap(heap.slice(1), m));
  };
  return (
    <Panel title={L("Heap: tree view and array view", "هرم: نمای درختی و نمای آرایه‌ای")}
      right={<Segmented value={max ? "max" : "min"} onChange={(v) => flip(v === "max")} color={mod.hex} options={[{ value: "max", label: L("Max heap", "هرم بیشینه") }, { value: "min", label: L("Min heap", "هرم کمینه") }]} />}>
      <KeyInput placeholder={L("key", "کلید")} onSubmit={(k) => heap.length < 32 && run(heapInsert(heap, k, max))}>
        {(k) => (
          <>
            <Button disabled={k === null || heap.length >= 32} onClick={() => k !== null && run(heapInsert(heap, k, max))}>{L("Insert", "درج")}</Button>
            <Button disabled={heap.length < 2} onClick={() => run(heapExtract(heap, max))}>{max ? L("Extract max", "حذف بیشینه") : L("Extract min", "حذف کمینه")}</Button>
          </>
        )}
      </KeyInput>
      <p className="mt-3 min-h-5 text-sm text-mute">{tx(f.note)}</p>
      <div className="mt-2">
        <TreeSvg
          root={tree.root}
          note={(n) => `[${tree.idx.get(n)}]`}
          fill={(n) => tone(tree.idx.get(n)!)}
          onHover={(n) => setHot(n ? tree.idx.get(n)! : null)}
          empty={L("empty heap", "هرم خالی")}
        />
      </div>
      <div className="mt-3">
        <Cells a={f.a.slice(1, f.size + 1)} base={1} colorOf={(i) => tone(i + 1)} onHover={(i) => setHot(i === null ? null : i + 1)} />
      </div>
      <div className="mt-3"><PlayerBar p={p} color={mod.hex} maxSpeed={8} /></div>
    </Panel>
  );
}

const SLIDE_174 = [4, 1, 3, 2, 16, 9, 10, 14, 8]; // BuildMaxheap's input on slide 174
const SLIDE_176 = [16, 4, 10, 14, 7, 9, 3, 2, 8, 1]; // only node 2 is out of place: Maxheapify(A, 2, 10)

function BuildAndSort() {
  const { L, tx } = useLang();
  const mod = getModule("heaps");
  const [items, setItems] = useState(SLIDE_174);
  const [mode, setMode] = useState<"build" | "sort">("build");
  const frames = useMemo(() => (mode === "build" ? buildHeap(items, true) : heapSort(items)), [items, mode]);
  const p = usePlayer(frames, 4);
  const f = p.f;
  return (
    <Panel title={L("Build-heap and heapsort", "ساخت هرم و مرتب‌سازی هرمی")}
      right={<Segmented value={mode} onChange={setMode} color={mod.hex} options={[{ value: "build", label: L("Build heap", "ساخت هرم") }, { value: "sort", label: L("Heapsort", "مرتب‌سازی هرمی") }]} />}>
      <NumList value={items} onChange={setItems} max={31} label={L("Input array", "آرایهٔ ورودی")} />
      <div className="mt-2 flex flex-wrap gap-2">
        <Button onClick={() => (setItems(SLIDE_174), setMode("build"))}>{L("Slide 174: BuildMaxheap", "اسلاید ۱۷۴: BuildMaxheap")}</Button>
        <Button onClick={() => (setItems(SLIDE_176), setMode("build"))}>{L("Slide 176: Maxheapify(A, 2, 10)", "اسلاید ۱۷۶: Maxheapify(A, 2, 10)")}</Button>
      </div>
      <p className="mt-3 min-h-5 text-sm text-mute">{tx(f.note)}</p>
      <div className="mt-2">
        <ArrayBars a={f.a.slice(1)} height={140} colorOf={(i) => (f.hl.includes(i + 1) ? (f.swap ? C.swap : C.compare) : i + 1 > f.size ? C.done : undefined)} sub={(i) => i + 1}
          onSet={p.i === 0 ? (i, v) => setItems(items.map((x, j) => (j === i ? v : x))) : undefined} />
      </div>
      <div className="mt-3"><PlayerBar p={p} color={mod.hex} maxSpeed={30} /></div>
      <p className="mt-2 text-xs text-dim">
        {L("Drag over the bars before pressing Play to redraw the input. ", "پیش از پخش، روی ستون‌ها بکشید تا ورودی را تغییر دهید. ")}
        {L("Build-heap sifts down every internal node from ⌊n/2⌋ to 1. Most nodes sit near the bottom and sift only a level or two, so the whole build is O(n), not O(n log n). Heapsort then swaps the root to the end n − 1 times: O(n log n), in place.", "ساخت هرم هر گرهٔ داخلی را از ⌊n/2⌋ تا ۱ به پایین غربال می‌کند. بیشتر گره‌ها نزدیک کف هستند و فقط یکی دو سطح پایین می‌روند، پس کل ساخت O(n) است نه O(n log n). سپس مرتب‌سازی هرمی n − 1 بار ریشه را به انتها می‌برد: O(n log n) و درجا.")}
      </p>
    </Panel>
  );
}

export default function Heaps() {
  const mod = getModule("heaps");
  const { L } = useLang();
  return (
    <div>
      <ModuleHeader mod={mod}>
        {L(
          "A max tree is a tree in which every node's key is at least its children's keys; a max heap is a complete binary tree that is also a max tree. Completeness lets it live in an array with no pointers, and the order rule keeps the largest key at the root.",
          "درخت بیشینه درختی است که کلید هر گره از کلید فرزندانش کمتر نباشد؛ هرم بیشینه یک درخت دودویی کامل است که درخت بیشینه هم باشد. کامل بودن اجازه می‌دهد بدون اشاره‌گر در یک آرایه ذخیره شود و قاعدهٔ ترتیب بزرگ‌ترین کلید را در ریشه نگه می‌دارد.",
        )}
      </ModuleHeader>
      <Section mod={mod} num="7.1" title={L("Insert and delete", "درج و حذف")}
        lead={L("Insert: place the key in the next free slot and swap it up while it beats its parent. Delete the root: move the last key to the root and swap it down toward the better child. Both walk one root-to-leaf path: O(log n).", "درج: کلید را در اولین خانهٔ خالی بگذار و تا وقتی از والدش بهتر است به بالا جابه‌جا کن. حذف ریشه: آخرین کلید را به ریشه ببر و به سمت فرزند بهتر پایین بفرست. هر دو فقط یک مسیر ریشه تا برگ را می‌پیمایند: O(log n).")}>
        <HeapLab />
      </Section>
      <Section mod={mod} num="7.2" title={L("Building a heap, and heapsort", "ساخت هرم و مرتب‌سازی هرمی")}>
        <BuildAndSort />
        <Callout title={L("Two consequences of deleting from a heap", "دو نتیجهٔ حذف از هرم")} tone="note">
          {L("Delete every key of a max heap and they come out in decreasing order (a min heap gives increasing order): that is heapsort. Insert that output into an empty BST and you get a chain leaning left, since every new key is smaller than all before it.", "اگر همهٔ کلیدهای یک هرم بیشینه را حذف کنید به ترتیب نزولی بیرون می‌آیند (هرم کمینه ترتیب صعودی می‌دهد): همان مرتب‌سازی هرمی. اگر این خروجی را در یک BST تهی درج کنید، زنجیره‌ای مورب به چپ به دست می‌آید، چون هر کلید تازه از همهٔ قبلی‌ها کوچک‌تر است.")}
        </Callout>
        <Callout title={L("How many different heaps?", "چند هرم متفاوت؟")} tone="idea">
          {L("In a min heap of the keys 1..n the root must be 1. For a full tree, n = 2ᵏ − 1, the other n − 1 keys split evenly between the two subtrees in any way, and each subtree is again a heap:", "در هرم کمینه با کلیدهای 1..n ریشه باید 1 باشد. برای درخت پر، n = 2ᵏ − 1، بقیهٔ n − 1 کلید به هر شکلی به‌طور مساوی بین دو زیردرخت تقسیم می‌شوند و هر زیردرخت دوباره یک هرم است:")}
          <div dir="ltr" className="my-2 font-mono text-ink">T(n) = C(n−1, (n−1)/2) · T((n−1)/2)²</div>
          <div dir="ltr" className="font-mono">T(3) = 2,   T(7) = C(6, 3)·2·2 = 80,   T(15) = C(14, 7)·80·80 = 21,964,800</div>
        </Callout>
        <Callout title={L("Priority queues", "صف اولویت")} tone="idea">
          {L("A heap is the standard priority queue: insert any item, always remove the most urgent. Dijkstra's algorithm in the next chapter keeps its frontier in a min-heap keyed by distance.", "هرم پیاده‌سازی استاندارد صف اولویت است: هر عنصری را درج کن و همیشه فوری‌ترین را حذف کن. الگوریتم دایکسترا در فصل بعد مرز جستجو را در یک هرم کمینه بر اساس فاصله نگه می‌دارد.")}
        </Callout>
      </Section>
    </div>
  );
}
