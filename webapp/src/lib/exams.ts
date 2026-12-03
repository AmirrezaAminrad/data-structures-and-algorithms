// Three mock midterm exams on slides 1-209. Every model answer that is a tree, array, code or order is
// computed here from the same code the chapters use, so a wrong key would also break a chapter's tests.
import type { Txt } from "./i18n";
import { Avl, bstDelete, bstFromKeys } from "./bst.ts";
import { buildHeap, heapExtract, heapInsert } from "./heap.ts";
import { huffmanFromWeights, treeCodes } from "./text.ts";
import { height, keys, node, parseExpr, rebuild, traverse, type TNode } from "./trees.ts";
import { LOOPS, master, strassen2, type M2 } from "./analysis.ts";

export type Part = { t: Txt } | { tree: TNode | null; cap: Txt } | { mono: string };

interface Base {
  id: string;
  pts: number;
  slides: string; // e.g. "93-95"
  q: Txt;
  code?: string;
}
export interface Mc extends Base { kind: "mc"; options: Txt[]; answer: number; why: Txt }
export interface Short extends Base { kind: "short"; answer: string; accept?: string[]; format: Txt; why: Txt }
export interface Written extends Base { kind: "written"; model: Part[]; scheme: [Txt, number][] }
export type Question = Mc | Short | Written;

export interface Exam {
  id: string;
  title: Txt;
  minutes: number;
  a: (Mc | Short)[]; // part A: objective, marked automatically
  b: Written[]; // part B: written, marked by the student against the model answer
}

const s = (x: string): Txt => [x, x];
const runs = (id: string, n: number) => LOOPS.find((l) => l.id === id)!.count(n);
/** Slide 32's triple loop, counted by running it. */
export function tripleLoop(n: number): number {
  let x = 0;
  for (let i = 1; i < n / 2; i++) for (let j = n / 2; j < n; j++) for (let k = 0; k < i + j; k++) x++;
  return x;
}
export const fa = (n: number | string) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[+d]).replace(/(?<=[۰-۹])\.(?=[۰-۹])/g, "٫");

/** Short answers: Persian/Arabic digits, Persian comma, spaces and brackets do not matter. */
export function normAnswer(v: string): string {
  return v
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[،؛;]/g, ",")
    .replace(/[\s[\](){}]/g, "")
    .toLowerCase();
}
export const isRight = (q: Short, v: string) => [q.answer, ...(q.accept ?? [])].some((a) => normAnswer(a) === normAnswer(v));

/* ───────────── helpers that turn the course code into answers ───────────── */

/** a[1..n] of a heap as the complete binary tree it encodes. */
export function heapTree(a: number[]): TNode | null {
  const mk = (i: number): TNode | null => (i < a.length ? node(a[i], mk(2 * i), mk(2 * i + 1)) : null);
  return mk(1);
}
const list = (a: number[]) => a.join(", ");
export const heapByInsertion = (xs: number[]) => xs.reduce((h, x) => heapInsert(h, x).at(-1)!.a, [0]);
export const deleteRoot = (h: number[]) => heapExtract(h).at(-1)!.a;
export const bottomUp = (xs: number[]) => buildHeap(xs).at(-1)!.a;

/** Insertion sort (slide 48): the array after each pass i = 2..n, and how often line 6 shifts a key. */
export function insertionPasses(input: number[]): { passes: number[][]; shifts: number } {
  const A = [...input], passes: number[][] = [];
  let shifts = 0;
  for (let i = 1; i < A.length; i++) {
    const key = A[i];
    let j = i - 1;
    while (j >= 0 && A[j] > key) (A[j + 1] = A[j]), j--, shifts++;
    A[j + 1] = key;
    passes.push([...A]);
  }
  return { passes, shifts };
}

/** Merge sort's merges, bottom level first (n a power of 2): each row lists the sorted runs after that level. */
export function mergeLevels(input: number[]): number[][][] {
  let runs = input.map((x) => [x]);
  const out: number[][][] = [];
  while (runs.length > 1) {
    const next: number[][] = [];
    for (let i = 0; i < runs.length; i += 2) next.push([...runs[i], ...runs[i + 1]].sort((x, y) => x - y));
    out.push((runs = next));
  }
  return out;
}

/** AVL inserts with the rotations named as on slide 179 (LL = left rotation, RR = right rotation). */
export function avlRun(seq: number[]): { root: TNode | null; rots: { key: number; kind: string; at: number }[] } {
  const t = new Avl(), rots: { key: number; kind: string; at: number }[] = [];
  for (const k of seq)
    for (const st of t.insert(k)) {
      const m = /^(LL|RR|LR|RL) rotation at (\d+)/.exec(st.note[0]);
      if (m) rots.push({ key: k, kind: m[1], at: +m[2] });
    }
  return { root: t.root, rots };
}

export function huffmanAnswer(table: [string, number][]) {
  const h = huffmanFromWeights(table);
  const merges = h.merges.map(([a, b]) => `${a.freq}+${b.freq}`);
  return { tree: huffTree(h.root), codes: treeCodes(h.root), bits: h.bits, merges, cap: [`Merges: ${merges.join(", ")}`, `ادغام‌ها: ${merges.join("، ")}`] as Txt };
}
const encode = (codes: Map<string, string>, w: string) => [...w].map((c) => codes.get(c)).join("");

/** A Huffman tree's nodes as TNode, leaves labelled "sym:w", inner nodes by weight. */
function huffTree(n: ReturnType<typeof huffmanFromWeights>["root"]): TNode | null {
  if (!n) return null;
  return node(n.sym !== undefined ? `${n.sym}:${n.freq}` : n.freq, huffTree(n.left ?? null), huffTree(n.right ?? null));
}

const ROT: Record<string, Txt> = {
  LL: ["LL (left rotation)", "LL (چرخش به چپ)"],
  RR: ["RR (right rotation)", "RR (چرخش به راست)"],
  LR: ["LR (left, then right)", "LR (چپ، سپس راست)"],
  RL: ["RL (right, then left)", "RL (راست، سپس چپ)"],
};
const rotLines = (r: ReturnType<typeof avlRun>["rots"]): Txt => [
  r.map((x) => `insert ${x.key}: ${ROT[x.kind][0]} at ${x.at}`).join("\n"),
  r.map((x) => `درج ${fa(x.key)}: ${ROT[x.kind][1]} در گره ${fa(x.at)}`).join("\n"),
];

/* ───────────── shared instructions ───────────── */

export const RULES: Txt[] = [
  ["Time: 90 minutes. Total: 20 points. Closed book; no calculator needed.", "زمان: ۹۰ دقیقه. بارم کل: ۲۰ نمره. بدون کتاب و جزوه؛ ماشین‌حساب لازم نیست."],
  ["Part A (4 points) is marked automatically when you submit. Part B (16 points) is written: work it on paper or in the answer box, then mark yourself against the model answer and marking scheme shown after you submit.", "بخش الف (۴ نمره) پس از ثبت به‌طور خودکار تصحیح می‌شود. بخش ب (۱۶ نمره) تشریحی است: روی کاغذ یا در کادر پاسخ حل کنید و پس از ثبت، خودتان را با پاسخ نمونه و بارم‌بندی تصحیح کنید."],
  ["Conventions of the slides: the root of a tree is at level 1 and the height is the largest level (slide 117), except for the AVL minimum-node count, where the root is at level 0 (slide 197). AVL rotations are named as on slide 179: LL = left rotation, RR = right rotation.", "قراردادهای اسلایدها: ریشهٔ درخت در سطح ۱ است و ارتفاع بیشترین سطح است (اسلاید ۱۱۷)، جز در شمارش حداقل گره‌های AVL که ریشه در سطح صفر است (اسلاید ۱۹۷). نام چرخش‌های AVL مطابق اسلاید ۱۷۹ است: LL = چرخش به چپ، RR = چرخش به راست."],
  ["The clock keeps running if you leave this page; at 0:00 the exam is submitted as it stands.", "اگر از این صفحه خارج شوید زمان متوقف نمی‌شود؛ در پایان زمان، آزمون با همان پاسخ‌ها ثبت می‌شود."],
];

/* ───────────── exam 1 ───────────── */

const e1Tree = rebuild("DGBAHEICF", "ABDGCEHIF", "pre");
const e1Bst = bstFromKeys([50, 30, 70, 20, 40, 60, 80, 35, 45, 65]);
const e1Del = bstDelete(e1Bst, 30).tree;
const e1Heap = heapByInsertion([10, 40, 15, 50, 30, 60, 35]);
const e1Heap2 = deleteRoot(e1Heap);
const e1Avl = avlRun([30, 20, 10, 40, 50, 45, 47]);
const e1Huf: [string, number][] = [["a", 5], ["b", 9], ["c", 12], ["d", 13], ["e", 16], ["f", 45]];
const e1H = huffmanAnswer(e1Huf);
const e1Ins = insertionPasses([7, 4, 9, 2, 6, 1]);
const m1 = master(3, 2, 0);

const exam1: Exam = {
  id: "mid1",
  title: ["Midterm exam 1", "آزمون میان‌ترم ۱"],
  minutes: 90,
  a: [
    { kind: "mc", id: "1a1", pts: 0.5, slides: "39-44", q: ["For f(n) = 3n² + 10·n·log n, which statement is true?", "برای f(n) = 3n² + 10·n·log n کدام گزاره درست است؟"],
      options: [s("f(n) = O(n log n)"), s("f(n) = Θ(n²)"), s("f(n) = o(n²)"), s("f(n) = ω(n²)")], answer: 1,
      why: ["n² dominates n·log n, so f grows exactly like n²: Θ(n²). It is not o(n²) or ω(n²), which are strict bounds.", "جملهٔ n² بر n·log n غالب است، پس f دقیقاً مثل n² رشد می‌کند: Θ(n²). کران‌های اکید o(n²) و ω(n²) برقرار نیستند."] },
    { kind: "short", id: "1a2", pts: 0.5, slides: "27-28", q: ["How many times does x = x + 1 run when n = 10?", "به ازای n = 10 دستور x = x + 1 چند بار اجرا می‌شود؟"],
      code: "for (j = 1; j <= n; j++)\n  for (i = 1; i <= j; i++)\n    x = x + 1;", answer: String(runs("triangle", 10)), format: ["a number", "یک عدد"],
      why: ["1 + 2 + … + n = n(n + 1)/2 = 55.", "1 + 2 + … + n = n(n + 1)/2 = ۵۵."] },
    { kind: "mc", id: "1a3", pts: 0.5, slides: "93-95", q: ["By the master theorem, T(n) = 4T(n/2) + n² is:", "طبق قضیهٔ اصلی، T(n) = 4T(n/2) + n² برابر است با:"],
      options: [s("Θ(n²)"), s("Θ(n² log n)"), s("Θ(n³)"), s("Θ(n log n)")], answer: 1,
      why: ["a = 4, b = 2, k = 2, so a = bᵏ and T(n) = Θ(nᵏ log n) = Θ(n² log n).", "a = 4، b = 2 و k = 2؛ پس a = bᵏ و T(n) = Θ(nᵏ log n) = Θ(n² log n)."] },
    { kind: "short", id: "1a4", pts: 0.5, slides: "99-101", q: ["Starting from an empty stack: PUSH 4, PUSH 7, POP, PUSH 2, PUSH 9, POP. Write the stack from bottom to top.", "از یک پشتهٔ خالی: PUSH 4، PUSH 7، POP، PUSH 2، PUSH 9، POP. محتوای پشته را از پایین به بالا بنویسید."],
      answer: "4, 2", format: ["keys separated by commas", "کلیدها با کاما جدا شوند"], why: ["POP removes the most recent key (7, then 9); 4 and 2 remain, 2 on top.", "POP همیشه آخرین کلید را برمی‌دارد (اول ۷، بعد ۹)؛ ۴ و ۲ می‌مانند و ۲ در بالاست."] },
    { kind: "short", id: "1a5", pts: 0.5, slides: "119", q: ["A binary tree has 10 nodes of degree 2. How many leaves does it have?", "یک درخت دودویی ۱۰ گره از درجهٔ ۲ دارد. چند برگ دارد؟"],
      answer: "11", format: ["a number", "یک عدد"], why: ["n₀ = n₂ + 1 = 11.", "n₀ = n₂ + 1 = ۱۱."] },
    { kind: "mc", id: "1a6", pts: 0.5, slides: "121", q: ["A complete binary tree of 20 nodes is stored in A[1..20]. Which are the parent of node 13 and the left child of node 9?", "یک درخت دودویی کامل با ۲۰ گره در A[1..20] ذخیره شده است. والد گرهٔ ۱۳ و فرزند چپ گرهٔ ۹ کدام‌اند؟"],
      options: [s("7 and 18"), s("6 and 19"), s("6 and 18"), s("6.5 and 18")], answer: 2,
      why: ["Parent of i is ⌊i/2⌋ = 6; left child of i is 2i = 18 (and 18 ≤ 20, so it exists).", "والد i برابر ⌊i/2⌋ = ۶ و فرزند چپ آن 2i = ۱۸ است (و چون ۱۸ ≤ ۲۰، وجود دارد)."] },
    { kind: "short", id: "1a7", pts: 0.5, slides: "159-166", q: ["Insert 50 into the max heap 45, 35, 23, 27, 21, 22, 4, 19 (array A[1..8]). Write the array afterwards.", "عدد ۵۰ را در هرم بیشینهٔ 45, 35, 23, 27, 21, 22, 4, 19 (آرایهٔ A[1..8]) درج کنید. آرایه را پس از درج بنویسید."],
      answer: list(heapInsert([0, 45, 35, 23, 27, 21, 22, 4, 19], 50).at(-1)!.a.slice(1)), format: ["keys in array order, separated by commas", "کلیدها به ترتیب آرایه، با کاما"],
      why: ["50 goes to A[9] under 27, then swaps up past 27, 35 and 45 to the root.", "۵۰ در A[9] زیر ۲۷ قرار می‌گیرد و سپس با ۲۷، ۳۵ و ۴۵ جابه‌جا می‌شود تا به ریشه برسد."] },
    { kind: "mc", id: "1a8", pts: 0.5, slides: "197", q: ["What is the minimum number of nodes in an AVL tree of height 4 (root at level 0, G₀ = 1, G₁ = 2)?", "حداقل تعداد گره‌های یک درخت AVL با ارتفاع ۴ چقدر است (ریشه در سطح صفر، G₀ = 1 و G₁ = 2)؟"],
      options: [s("7"), s("12"), s("15"), s("16")], answer: 1,
      why: ["Gₕ = Gₕ₋₁ + Gₕ₋₂ + 1: 1, 2, 4, 7, 12.", "Gₕ = Gₕ₋₁ + Gₕ₋₂ + 1: ۱، ۲، ۴، ۷، ۱۲."] },
  ],
  b: [
    { kind: "written", id: "1b1", pts: 2.5, slides: "25, 34, 93-94",
      q: ["n is a power of 2. Write the recurrence for the running time of f and solve it with the master theorem.", "n توانی از ۲ است. رابطهٔ بازگشتی زمان اجرای f را بنویسید و با قضیهٔ اصلی حل کنید."],
      code: "int f(int n) {\n  if (n <= 1) return 1;\n  return f(n/2) + f(n/2) + f(n/2) + n;\n}",
      model: [
        { t: ["Each call does a constant amount of work and makes three calls on n/2:", "هر فراخوانی کار ثابتی انجام می‌دهد و سه فراخوانی روی n/2 دارد:"] },
        { mono: "T(n) = 3T(n/2) + c,   T(1) = c" },
        { t: [`a = 3, b = 2, k = 0, so a > bᵏ (3 > 1): T(n) = Θ(n^(log_b a)) = Θ(n^log₂3) ≈ Θ(n^${m1.crit.toFixed(2)}).`, `a = 3، b = 2، k = 0؛ پس a > bᵏ (۳ > ۱) و T(n) = Θ(n^(log_b a)) = Θ(n^log₂3) ≈ Θ(n^${m1.crit.toFixed(2)}).`] },
      ],
      scheme: [[["Recurrence with three calls on n/2", "رابطهٔ بازگشتی با سه فراخوانی روی n/2"], 1], [["a, b, k identified", "تعیین a، b و k"], 0.5], [["Correct case and Θ(n^log₂3)", "حالت درست و Θ(n^log₂3)"], 1]] },
    { kind: "written", id: "1b2", pts: 2, slides: "45-52",
      q: ["Sort 7, 4, 9, 2, 6, 1 with INSERTION-SORT (slide 48). Write the array after each pass of the for loop (i = 2, …, 6) and count how many times line 6, A[j + 1] = A[j], runs.", "آرایهٔ 7, 4, 9, 2, 6, 1 را با INSERTION-SORT (اسلاید ۴۸) مرتب کنید. آرایه را پس از هر دور حلقهٔ for (i = 2, …, 6) بنویسید و بشمارید خط ۶، یعنی A[j + 1] = A[j]، چند بار اجرا می‌شود."],
      model: [
        { mono: e1Ins.passes.map((p, i) => `i = ${i + 2}:  ${list(p)}`).join("\n") },
        { t: [`Line 6 runs ${e1Ins.shifts} times: once for every pair that is out of order (an inversion).`, `خط ۶ در مجموع ${fa(e1Ins.shifts)} بار اجرا می‌شود: یک بار برای هر جفت نامرتب (وارونگی).`] },
      ],
      scheme: [[["Five correct passes (0.3 each)", "پنج دور درست (هر کدام ۰٫۳)"], 1.5], [["Number of shifts", "تعداد جابه‌جایی‌ها"], 0.5]] },
    { kind: "written", id: "1b3", pts: 2.5, slides: "125-133",
      q: ["Build the binary tree whose inorder is D G B A H E I C F and preorder is A B D G C E H I F. Then write its postorder and its height.", "درخت دودویی با پیمایش میان‌ترتیب D G B A H E I C F و پیش‌ترتیب A B D G C E H I F را رسم کنید. سپس پیمایش پس‌ترتیب و ارتفاع آن را بنویسید."],
      model: [
        { tree: e1Tree, cap: ["The first preorder key is the root; it splits the inorder into the left and right subtrees.", "اولین کلید پیش‌ترتیب ریشه است و پیمایش میان‌ترتیب را به زیردرخت چپ و راست تقسیم می‌کند."] },
        { mono: `postorder: ${keys(traverse(e1Tree, "post")).split("").join(" ")}\nheight: ${height(e1Tree)}` },
      ],
      scheme: [[["Correct tree", "درخت درست"], 1.5], [["Postorder", "پیمایش پس‌ترتیب"], 0.5], [["Height (root at level 1)", "ارتفاع (ریشه در سطح ۱)"], 0.5]] },
    { kind: "written", id: "1b4", pts: 2, slides: "137-153",
      q: ["Insert 50, 30, 70, 20, 40, 60, 80, 35, 45, 65 in this order into an empty BST and draw it. Then delete 30, replacing it with its in-order successor (the smallest key of its right subtree), and draw the result.", "کلیدهای 50, 30, 70, 20, 40, 60, 80, 35, 45, 65 را به همین ترتیب در یک BST تهی درج و درخت را رسم کنید. سپس ۳۰ را حذف کنید و به جای آن جانشین میان‌ترتیبش (کوچک‌ترین کلید زیردرخت راستش) را بگذارید و نتیجه را رسم کنید."],
      model: [
        { tree: e1Bst, cap: ["After the insertions", "پس از درج‌ها"] },
        { tree: e1Del, cap: ["30 has two children; its successor 35 takes its place and is removed from below 40.", "۳۰ دو فرزند دارد؛ جانشینش ۳۵ جای آن را می‌گیرد و از زیر ۴۰ حذف می‌شود."] },
      ],
      scheme: [[["Correct BST", "BST درست"], 1], [["Correct deletion", "حذف درست"], 1]] },
    { kind: "written", id: "1b5", pts: 2.5, slides: "159-169",
      q: ["Build a max heap by inserting 10, 40, 15, 50, 30, 60, 35 one at a time into an empty heap (as on slides 162-164). Draw the final heap and write its array. Then delete the root once and write the new array.", "با درج یکی‌یکی کلیدهای 10, 40, 15, 50, 30, 60, 35 در یک هرم تهی (مثل اسلایدهای ۱۶۲ تا ۱۶۴) یک هرم بیشینه بسازید. هرم نهایی را رسم و آرایهٔ آن را بنویسید. سپس یک بار ریشه را حذف کنید و آرایهٔ جدید را بنویسید."],
      model: [
        { tree: heapTree(e1Heap), cap: ["After the seven insertions", "پس از هفت درج"] },
        { mono: `A = ${list(e1Heap.slice(1))}\nafter deleting the root: ${list(e1Heap2.slice(1))}` },
        { t: ["Delete: the last key (35) moves to the root and sifts down toward the larger child.", "حذف: آخرین کلید (۳۵) به ریشه می‌رود و به سمت فرزند بزرگ‌تر پایین می‌آید."] },
      ],
      scheme: [[["Correct heap after the insertions", "هرم درست پس از درج‌ها"], 1.5], [["Correct array after deleting the root", "آرایهٔ درست پس از حذف ریشه"], 1]] },
    { kind: "written", id: "1b6", pts: 2.5, slides: "178-196",
      q: ["Insert 30, 20, 10, 40, 50, 45, 47 in this order into an empty AVL tree. Name every rotation (slide 179's names) and the node where it happens, and draw the final tree.", "کلیدهای 30, 20, 10, 40, 50, 45, 47 را به همین ترتیب در یک درخت AVL تهی درج کنید. هر چرخش را با نام اسلاید ۱۷۹ و گرهی که در آن رخ می‌دهد بنویسید و درخت نهایی را رسم کنید."],
      model: [{ t: rotLines(e1Avl.rots) }, { tree: e1Avl.root, cap: ["Final tree", "درخت نهایی"] }],
      scheme: [[["Each rotation named and placed (0.375 each)", "نام و محل هر چرخش (هر کدام ۰٫۳۷۵)"], 1.5], [["Correct final tree", "درخت نهایی درست"], 1]] },
    { kind: "written", id: "1b7", pts: 2, slides: "198-209",
      q: ["Build the Huffman tree for the table below (smaller weight on the left, left edge = 0). Write every code, the total number of bits Σ weight × length, and the code of the word “face”.", "درخت هافمن جدول زیر را بسازید (وزن کمتر در چپ، یال چپ = ۰). کد هر حرف، مجموع بیت‌ها Σ فراوانی × طول کد، و کد کلمهٔ «face» را بنویسید."],
      code: e1Huf.map(([c, w]) => `${c}:${w}`).join("   "),
      model: [
        { tree: e1H.tree, cap: e1H.cap },
        { mono: `${[...e1H.codes].sort().map(([c, x]) => `${c} = ${x}`).join("   ")}\nΣ weight × length = ${e1H.bits}\nface = ${encode(e1H.codes, "face")}` },
      ],
      scheme: [[["Correct tree", "درخت درست"], 1], [["Codes and total", "کدها و مجموع"], 0.5], [["Code of “face”", "کد «face»"], 0.5]] },
  ],
};

/* ───────────── exam 2 ───────────── */

const e2Tree = rebuild("HDIBEAFCG", "HIDEBFGCA", "post");
const e2Bst = bstFromKeys([45, 25, 65, 15, 35, 55, 75, 30, 40, 60]);
const e2Del1 = bstDelete(e2Bst, 65).tree;
const e2Del2 = bstDelete(e2Del1, 15).tree;
const e2Build = bottomUp([5, 12, 8, 3, 15, 7, 10, 1]);
const heapsortAfter = (h: number[], k: number) => {
  let heap = h, tail: number[] = [];
  for (let i = 0; i < k; i++) (tail = [heap[1], ...tail]), (heap = deleteRoot(heap));
  return [...heap.slice(1), ...tail];
};
const e2Avl = avlRun([50, 40, 45, 60, 70, 65, 55]);
const e2Huf: [string, number][] = [["a", 3], ["b", 8], ["c", 6], ["d", 15], ["e", 21], ["f", 2]];
const e2H = huffmanAnswer(e2Huf);
const e2Merge = mergeLevels([38, 16, 27, 5, 43, 9, 21, 12]);
const e2Queue = { head: 1, tail: 2 };

const exam2: Exam = {
  id: "mid2",
  title: ["Midterm exam 2", "آزمون میان‌ترم ۲"],
  minutes: 90,
  a: [
    { kind: "mc", id: "2a1", pts: 0.5, slides: "43-44", q: ["If f(n) = O(g(n)), which of these must hold?", "اگر f(n) = O(g(n)) باشد، کدام گزینه حتماً برقرار است؟"],
      options: [s("g(n) = O(f(n))"), s("f(n) = Θ(g(n))"), s("g(n) = Ω(f(n))"), s("f(n) = o(g(n))")], answer: 2,
      why: ["Transpose symmetry (slide 44): f = O(g) ⇔ g = Ω(f). The others need more than an upper bound.", "تقارن ترانهاده (اسلاید ۴۴): f = O(g) ⇔ g = Ω(f). بقیه به چیزی بیش از یک کران بالا نیاز دارند."] },
    { kind: "short", id: "2a2", pts: 0.5, slides: "31", q: ["How many times does x = x + 1 run when n = 100?", "به ازای n = 100 دستور x = x + 1 چند بار اجرا می‌شود؟"],
      code: "i = n;\nwhile (i > 1) {\n  x = x + 1;\n  i = i / 2;   // integer division\n}", answer: String(runs("halving", 100)), format: ["a number", "یک عدد"],
      why: ["i takes 100, 50, 25, 12, 6, 3 before reaching 1: ⌊log₂ 100⌋ = 6 times.", "i مقدارهای ۱۰۰، ۵۰، ۲۵، ۱۲، ۶ و ۳ را می‌گیرد و بعد ۱ می‌شود: ⌊log₂ 100⌋ = ۶ بار."] },
    { kind: "mc", id: "2a3", pts: 0.5, slides: "93-95", q: ["By the master theorem, T(n) = 8T(n/2) + n² is:", "طبق قضیهٔ اصلی، T(n) = 8T(n/2) + n² برابر است با:"],
      options: [s("Θ(n²)"), s("Θ(n² log n)"), s("Θ(n³)"), s("Θ(n⁸)")], answer: 2,
      why: ["a = 8 > bᵏ = 2² = 4, so T(n) = Θ(n^log₂8) = Θ(n³).", "a = 8 > bᵏ = 2² = 4، پس T(n) = Θ(n^log₂8) = Θ(n³)."] },
    { kind: "short", id: "2a4", pts: 0.5, slides: "103-105", q: ["A circular queue Q[1..6] is empty with Q.head = Q.tail = 5. Run ENQUEUE 1, ENQUEUE 2, ENQUEUE 3, DEQUEUE, DEQUEUE (slide 105). Write Q.head and Q.tail.", "صف حلقوی Q[1..6] خالی است و Q.head = Q.tail = 5. عملیات ENQUEUE 1، ENQUEUE 2، ENQUEUE 3، DEQUEUE، DEQUEUE (اسلاید ۱۰۵) را اجرا کنید. Q.head و Q.tail را بنویسید."],
      answer: `${e2Queue.head}, ${e2Queue.tail}`, format: ["head, tail", "head، tail"],
      why: ["The three keys go to Q[5], Q[6], Q[1], so tail wraps 5 → 6 → 1 → 2. Two dequeues move head 5 → 6 → 1.", "سه کلید در Q[5]، Q[6] و Q[1] قرار می‌گیرند، پس tail دور می‌زند: ۵ → ۶ → ۱ → ۲. دو DEQUEUE هم head را ۵ → ۶ → ۱ می‌برند."] },
    { kind: "short", id: "2a5", pts: 0.5, slides: "119", q: ["What is the largest number of nodes a binary tree of height 5 can have?", "یک درخت دودویی با ارتفاع ۵ حداکثر چند گره دارد؟"],
      answer: "31", format: ["a number", "یک عدد"], why: ["2ʰ − 1 = 2⁵ − 1 = 31 (root at level 1).", "2ʰ − 1 = 2⁵ − 1 = ۳۱ (ریشه در سطح ۱)."] },
    { kind: "mc", id: "2a6", pts: 0.5, slides: "125-133", q: ["A binary tree has preorder A B D E C F and inorder D B E A C F. What is its postorder?", "پیمایش پیش‌ترتیب یک درخت دودویی A B D E C F و میان‌ترتیب آن D B E A C F است. پیمایش پس‌ترتیب آن کدام است؟"],
      options: [s("D B E F C A"), s("D E B F C A"), s("E D B F C A"), s("D E B C F A")], answer: 1,
      why: ["A is the root, D B E the left subtree (root B), C F the right subtree (root C, right child F).", "A ریشه است، D B E زیردرخت چپ (با ریشهٔ B) و C F زیردرخت راست (با ریشهٔ C و فرزند راست F)."] },
    { kind: "short", id: "2a7", pts: 0.5, slides: "174-176", q: ["Run BuildMaxheap (slide 174) on A = 3, 9, 2, 1, 4, 5. Write the resulting array.", "BuildMaxheap (اسلاید ۱۷۴) را روی A = 3, 9, 2, 1, 4, 5 اجرا کنید. آرایهٔ حاصل را بنویسید."],
      answer: list(bottomUp([3, 9, 2, 1, 4, 5]).slice(1)), format: ["keys in array order, separated by commas", "کلیدها به ترتیب آرایه، با کاما"],
      why: ["i = 3: 2 ↔ 5. i = 2: 9 is fine. i = 1: 3 ↔ 9, then 3 ↔ 4.", "i = 3: جابه‌جایی ۲ و ۵. i = 2: گرهٔ ۹ درست است. i = 1: جابه‌جایی ۳ و ۹ و سپس ۳ و ۴."] },
    { kind: "mc", id: "2a8", pts: 0.5, slides: "179-183", q: ["Inserting 3, 1, 2 into an empty AVL tree needs which rotation (slide 179's names)?", "درج 3, 1, 2 در یک درخت AVL تهی به کدام چرخش نیاز دارد (با نام‌گذاری اسلاید ۱۷۹)؟"],
      options: [s("LL"), s("RR"), s("RL"), s("LR")], answer: 3,
      why: ["3 has balance +2 and its left child 1 leans right: rotate left at 1, then right at 3 (LR).", "ضریب توازن ۳ برابر +۲ است و فرزند چپش ۱ به راست سنگین است: چرخش به چپ در ۱ و سپس به راست در ۳ (LR)."] },
  ],
  b: [
    { kind: "written", id: "2b1", pts: 2.5, slides: "35-37",
      q: ["Sequential search on S[1..n]: x is in the array with probability p, and if present it is equally likely to be at any position. Derive the average number of comparisons A(n), evaluate it for p = 1 and p = 1/2, and give the best and worst cases.", "جستجوی ترتیبی روی S[1..n]: کلید x با احتمال p در آرایه هست و اگر باشد، احتمال قرار گرفتنش در هر خانه یکسان است. میانگین تعداد مقایسه‌ها A(n) را به دست آورید، مقدار آن را برای p = 1 و p = 1/2 حساب کنید و بهترین و بدترین حالت را بنویسید."],
      model: [
        { mono: "A(n) = Σ_{k=1..n} k · (p/n) + n · (1 − p)\n     = (p/n) · n(n + 1)/2 + n(1 − p)\n     = n(1 − p/2) + p/2" },
        { t: ["p = 1: A(n) = (n + 1)/2.   p = 1/2: A(n) = 3n/4 + 1/4.   Best case B(n) = 1, worst case W(n) = n.", "p = 1: A(n) = (n + 1)/2.   p = 1/2: A(n) = 3n/4 + 1/4.   بهترین حالت B(n) = 1 و بدترین حالت W(n) = n."] },
      ],
      scheme: [[["The two terms of the sum", "دو جملهٔ مجموع"], 1], [["Simplified A(n)", "سادهٔ A(n)"], 0.5], [["Values for p = 1 and p = 1/2", "مقدار برای p = 1 و p = 1/2"], 0.5], [["Best and worst case", "بهترین و بدترین حالت"], 0.5]] },
    { kind: "written", id: "2b2", pts: 2, slides: "62-75",
      q: ["Sort 38, 16, 27, 5, 43, 9, 21, 12 with MERGE-SORT. Show the sorted runs after each level of merging, say how many times MERGE is called, and give the recurrence and order of the running time.", "آرایهٔ 38, 16, 27, 5, 43, 9, 21, 12 را با MERGE-SORT مرتب کنید. زیرآرایه‌های مرتب پس از هر مرحلهٔ ادغام را نشان دهید، بگویید MERGE چند بار فراخوانی می‌شود و رابطهٔ بازگشتی و مرتبهٔ زمان اجرا را بنویسید."],
      model: [
        { mono: e2Merge.map((lv, i) => `merge level ${i + 1}:  ${lv.map((r) => `[${list(r)}]`).join(" ")}`).join("\n") },
        { t: ["MERGE is called n − 1 = 7 times (4 + 2 + 1). T(n) = 2T(n/2) + cn, so a = bᵏ and T(n) = Θ(n log n).", "MERGE به تعداد n − 1 = ۷ بار فراخوانی می‌شود (۴ + ۲ + ۱). T(n) = 2T(n/2) + cn، پس a = bᵏ و T(n) = Θ(n log n)."] },
      ],
      scheme: [[["Three correct merge levels", "سه مرحلهٔ ادغام درست"], 1], [["Number of MERGE calls", "تعداد فراخوانی MERGE"], 0.5], [["Recurrence and Θ(n log n)", "رابطهٔ بازگشتی و Θ(n log n)"], 0.5]] },
    { kind: "written", id: "2b3", pts: 2.5, slides: "125-135",
      q: ["Build the binary tree whose inorder is H D I B E A F C G and postorder is H I D E B F G C A. Then write its preorder and its level-order traversal.", "درخت دودویی با پیمایش میان‌ترتیب H D I B E A F C G و پس‌ترتیب H I D E B F G C A را رسم کنید. سپس پیمایش پیش‌ترتیب و سطحی آن را بنویسید."],
      model: [
        { tree: e2Tree, cap: ["The last postorder key is the root.", "آخرین کلید پس‌ترتیب ریشه است."] },
        { mono: `preorder:    ${keys(traverse(e2Tree, "pre")).split("").join(" ")}\nlevel order: ${keys(traverse(e2Tree, "level")).split("").join(" ")}` },
      ],
      scheme: [[["Correct tree", "درخت درست"], 1.5], [["Preorder", "پیش‌ترتیب"], 0.5], [["Level order", "پیمایش سطحی"], 0.5]] },
    { kind: "written", id: "2b4", pts: 2, slides: "144-154",
      q: ["Insert 45, 25, 65, 15, 35, 55, 75, 30, 40, 60 into an empty BST. Write the keys compared when searching for 40. Then delete 65 (replace it with its in-order successor) and then 15, and write the inorder of the final tree.", "کلیدهای 45, 25, 65, 15, 35, 55, 75, 30, 40, 60 را در یک BST تهی درج کنید. کلیدهایی را که هنگام جستجوی ۴۰ مقایسه می‌شوند بنویسید. سپس ۶۵ (با جایگزینی جانشین میان‌ترتیبش) و بعد ۱۵ را حذف کنید و پیمایش میان‌ترتیب درخت نهایی را بنویسید."],
      model: [
        { tree: e2Bst, cap: ["After the insertions. Searching 40 compares 45, 25, 35, 40.", "پس از درج‌ها. جستجوی ۴۰ با ۴۵، ۲۵، ۳۵ و ۴۰ مقایسه می‌کند."] },
        { tree: e2Del2, cap: ["65 had two children: its successor 75 replaces it. 15 was a leaf and is simply cut.", "۶۵ دو فرزند داشت: جانشینش ۷۵ جای آن را گرفت. ۱۵ برگ بود و فقط حذف می‌شود."] },
        { mono: `inorder: ${list(traverse(e2Del2, "in").map((n) => n.key as number))}` },
      ],
      scheme: [[["Correct BST and search path", "BST و مسیر جستجوی درست"], 0.75], [["Both deletions", "هر دو حذف"], 1], [["Inorder", "میان‌ترتیب"], 0.25]] },
    { kind: "written", id: "2b5", pts: 2.5, slides: "172-176",
      q: ["Run BuildMaxheap (slide 174) on A = 5, 12, 8, 3, 15, 7, 10, 1 and write the array after it. Then run the first two iterations of Heapsort's loop (slide 173: exchange A[1] with A[i], then MaxHeapify(A, 1, i − 1)) and write the array after each.", "BuildMaxheap (اسلاید ۱۷۴) را روی A = 5, 12, 8, 3, 15, 7, 10, 1 اجرا کنید و آرایه را بنویسید. سپس دو دور اول حلقهٔ Heapsort (اسلاید ۱۷۳: جابه‌جایی A[1] و A[i] و سپس MaxHeapify(A, 1, i − 1)) را اجرا کنید و آرایه را پس از هر دور بنویسید."],
      model: [
        { tree: heapTree(e2Build), cap: ["After BuildMaxheap: i runs from ⌊8/2⌋ = 4 down to 1.", "پس از BuildMaxheap: i از ⌊8/2⌋ = ۴ تا ۱."] },
        { mono: `BuildMaxheap:  ${list(e2Build.slice(1))}\nafter i = 8:   ${list(heapsortAfter(e2Build, 1))}\nafter i = 7:   ${list(heapsortAfter(e2Build, 2))}` },
      ],
      scheme: [[["Correct heap", "هرم درست"], 1.5], [["Two heapsort iterations (0.5 each)", "دو دور heapsort (هر کدام ۰٫۵)"], 1]] },
    { kind: "written", id: "2b6", pts: 2.5, slides: "178-196",
      q: ["Insert 50, 40, 45, 60, 70, 65, 55 in this order into an empty AVL tree. Name every rotation (slide 179's names) and the node where it happens, and draw the final tree.", "کلیدهای 50, 40, 45, 60, 70, 65, 55 را به همین ترتیب در یک درخت AVL تهی درج کنید. هر چرخش را با نام اسلاید ۱۷۹ و گرهی که در آن رخ می‌دهد بنویسید و درخت نهایی را رسم کنید."],
      model: [{ t: rotLines(e2Avl.rots) }, { tree: e2Avl.root, cap: ["Final tree", "درخت نهایی"] }],
      scheme: [[["Each rotation named and placed (0.5 each)", "نام و محل هر چرخش (هر کدام ۰٫۵)"], 1.5], [["Correct final tree", "درخت نهایی درست"], 1]] },
    { kind: "written", id: "2b7", pts: 2, slides: "198-209",
      q: [`Build the Huffman tree for the table below (smaller weight on the left, left edge = 0) and write every code. Then decode the bit string ${encode(e2H.codes, "fade")}.`, `درخت هافمن جدول زیر را بسازید (وزن کمتر در چپ، یال چپ = ۰) و کد هر حرف را بنویسید. سپس رشتهٔ بیتی ${encode(e2H.codes, "fade")} را رمزگشایی کنید.`],
      code: e2Huf.map(([c, w]) => `${c}:${w}`).join("   "),
      model: [
        { tree: e2H.tree, cap: e2H.cap },
        { mono: `${[...e2H.codes].sort().map(([c, x]) => `${c} = ${x}`).join("   ")}\n${encode(e2H.codes, "fade")} = fade` },
      ],
      scheme: [[["Correct tree", "درخت درست"], 1], [["Codes", "کدها"], 0.5], [["Decoded word", "کلمهٔ رمزگشایی‌شده"], 0.5]] },
  ],
};

/* ───────────── exam 3 ───────────── */

const e3Expr = parseExpr("(A+B)*C-D/(E-F)");
const e3Bst = bstFromKeys([40, 60, 50, 33, 55, 11, 70, 45]);
const e3Del = bstDelete(bstDelete(e3Bst, 11).tree, 60).tree;
const e3Heap0 = [0, 60, 50, 40, 30, 20, 35, 10, 5];
const e3Del1 = deleteRoot(e3Heap0), e3Del2 = deleteRoot(e3Del1), e3Ins = heapInsert(e3Del2, 55).at(-1)!.a;
const e3Avl = avlRun([10, 30, 20, 40, 50, 35, 33]);
const e3Huf: [string, number][] = [["e", 30], ["r", 16], ["a", 12], ["s", 7], ["n", 4], ["t", 2]];
const e3H = huffmanAnswer(e3Huf);
const e3A: M2 = [2, 1, 3, 4], e3B: M2 = [1, 2, 0, 1];
const e3S = strassen2(e3A, e3B);

const exam3: Exam = {
  id: "mid3",
  title: ["Midterm exam 3", "آزمون میان‌ترم ۳"],
  minutes: 90,
  a: [
    { kind: "mc", id: "3a1", pts: 0.5, slides: "39-44", q: ["Which statement is true?", "کدام گزاره درست است؟"],
      options: [s("2^(2n) = O(2ⁿ)"), s("n·log n = Ω(n²)"), s("2^(n+1) = O(2ⁿ)"), s("n = ω(n)")], answer: 2,
      why: ["2^(n+1) = 2·2ⁿ ≤ c·2ⁿ with c = 2. But 2^(2n) = 4ⁿ outgrows every c·2ⁿ, n log n < n², and nothing is ω of itself.", "2^(n+1) = 2·2ⁿ و با c = 2 کران برقرار است. اما 2^(2n) = 4ⁿ از هر c·2ⁿ بزرگ‌تر می‌شود، n log n از n² کوچک‌تر است و هیچ تابعی ω خودش نیست."] },
    { kind: "short", id: "3a2", pts: 0.5, slides: "32", q: ["How many times does x = x + 1 run when n = 8?", "به ازای n = 8 دستور x = x + 1 چند بار اجرا می‌شود؟"],
      code: "for (i = 1; i < n / 2; i++)\n  for (j = n / 2; j < n; j++)\n    for (k = 0; k < i + j; k++)\n      x = x + 1;", answer: String(tripleLoop(8)), format: ["a number", "یک عدد"],
      why: ["i = 1..3 and j = 4..7, and the inner loop runs i + j times: Σ (i + j) = 4·(1+2+3) + 3·(4+5+6+7) = 24 + 66 = 90.", "i = 1..3 و j = 4..7 و حلقهٔ درونی i + j بار اجرا می‌شود: Σ (i + j) = 4·(1+2+3) + 3·(4+5+6+7) = 24 + 66 = ۹۰."] },
    { kind: "mc", id: "3a3", pts: 0.5, slides: "93-95", q: ["By the master theorem, T(n) = T(n/2) + 1 (binary search) is:", "طبق قضیهٔ اصلی، T(n) = T(n/2) + 1 (جستجوی دودویی) برابر است با:"],
      options: [s("Θ(1)"), s("Θ(n)"), s("Θ(n log n)"), s("Θ(log n)")], answer: 3,
      why: ["a = 1, b = 2, k = 0: a = bᵏ, so Θ(n⁰ log n) = Θ(log n).", "a = 1، b = 2، k = 0: پس a = bᵏ و Θ(n⁰ log n) = Θ(log n)."] },
    { kind: "mc", id: "3a4", pts: 0.5, slides: "106-113", q: ["Which operation takes Θ(1) on a doubly linked list but Θ(n) in the worst case on an array of n keys?", "کدام عمل روی لیست دوپیوندی Θ(1) است ولی روی آرایه‌ای با n کلید در بدترین حالت Θ(n)؟"],
      options: [["Insert a new first element", "درج یک عنصر جدید در ابتدا"], ["Access the i-th element", "دسترسی به عنصر iام"], ["Search for a key", "جستجوی یک کلید"], ["Find the largest key", "یافتن بزرگ‌ترین کلید"]], answer: 0,
      why: ["LIST-PREPEND sets four pointers (x.next, L.head.prev, L.head, x.prev); an array must shift all n keys. Access by index is the other way round, and search or maximum is Θ(n) on both.", "LIST-PREPEND فقط چهار اشاره‌گر (x.next، L.head.prev، L.head و x.prev) را تنظیم می‌کند ولی آرایه باید همهٔ n کلید را جابه‌جا کند. دسترسی با اندیس برعکس است و جستجو یا یافتن بیشینه در هر دو Θ(n) است."] },
    { kind: "short", id: "3a5", pts: 0.5, slides: "121", q: ["What is the depth of a complete binary tree with 100 nodes?", "عمق یک درخت دودویی کامل با ۱۰۰ گره چقدر است؟"],
      answer: "7", format: ["a number", "یک عدد"], why: ["Dₙ = ⌊log₂ n⌋ + 1 = 6 + 1 = 7.", "Dₙ = ⌊log₂ n⌋ + 1 = ۶ + ۱ = ۷."] },
    { kind: "short", id: "3a6", pts: 0.5, slides: "137-154", q: ["Insert 52, 17, 80, 9, 33, 61 into an empty BST. Write its preorder.", "کلیدهای 52, 17, 80, 9, 33, 61 را در یک BST تهی درج کنید. پیمایش پیش‌ترتیب آن را بنویسید."],
      answer: list(traverse(bstFromKeys([52, 17, 80, 9, 33, 61]), "pre").map((n) => n.key as number)), format: ["keys separated by commas", "کلیدها با کاما"],
      why: ["52 is the root, 17 (children 9, 33) on the left, 80 (left child 61) on the right; preorder is VLR.", "۵۲ ریشه است، ۱۷ (با فرزندان ۹ و ۳۳) در چپ و ۸۰ (با فرزند چپ ۶۱) در راست؛ پیش‌ترتیب یعنی VLR."] },
    { kind: "short", id: "3a7", pts: 0.5, slides: "171", q: ["How many different min heaps can be built from the 7 keys 1, 2, …, 7?", "با ۷ کلید ۱ تا ۷ چند هرم کمینهٔ متفاوت می‌توان ساخت؟"],
      answer: "80", format: ["a number", "یک عدد"], why: ["T(7) = C(6, 3)·T(3)·T(3) = 20·2·2 = 80.", "T(7) = C(6, 3)·T(3)·T(3) = 20·2·2 = ۸۰."] },
    { kind: "mc", id: "3a8", pts: 0.5, slides: "189-192", q: ["After rightRotate(y) on slide 189 (x = y->left; T2 = x->right; x->right = y; y->left = T2; return x;), which node is the root of the subtree?", "پس از rightRotate(y) در اسلاید ۱۸۹ (x = y->left; T2 = x->right; x->right = y; y->left = T2; return x;) کدام گره ریشهٔ زیردرخت است؟"],
      options: [s("y"), s("x"), s("T2"), s("y->right")], answer: 1,
      why: ["x, the old left child, is returned as the new root; y becomes its right child and T2 moves under y.", "x، فرزند چپ قبلی، به عنوان ریشهٔ جدید برگردانده می‌شود؛ y فرزند راست آن می‌شود و T2 به زیر y منتقل می‌شود."] },
  ],
  b: [
    { kind: "written", id: "3b1", pts: 2.5, slides: "39-41",
      q: ["Prove that f(n) = 5n² + 20n + 100 is Θ(n²): give constants c₁, c₂ and n₀ and show why they work.", "ثابت کنید f(n) = 5n² + 20n + 100 از Θ(n²) است: ثابت‌های c₁، c₂ و n₀ را بدهید و نشان دهید چرا درست‌اند."],
      model: [
        { t: ["Upper bound (as on slide 41): divide by n²: 5 + 20/n + 100/n² ≤ c₂. For n ≥ n₀ = 1 the left side is at most 5 + 20 + 100, so c₂ = 125 works.", "کران بالا (مثل اسلاید ۴۱): تقسیم بر n²: 5 + 20/n + 100/n² ≤ c₂. برای n ≥ n₀ = 1 سمت چپ حداکثر 5 + 20 + 100 است، پس c₂ = 125 کافی است."] },
        { t: ["Lower bound: 20n + 100 > 0, so 5n² ≤ f(n) for every n ≥ 1: c₁ = 5.", "کران پایین: چون 20n + 100 > 0، برای هر n ≥ 1 داریم 5n² ≤ f(n): c₁ = 5."] },
        { mono: "5·n² ≤ 5n² + 20n + 100 ≤ 125·n²   for all n ≥ 1   ⇒   f(n) = Θ(n²)" },
      ],
      scheme: [[["Upper bound with c₂, n₀", "کران بالا با c₂ و n₀"], 1], [["Lower bound with c₁", "کران پایین با c₁"], 1], [["Conclusion by the definition of Θ", "نتیجه‌گیری با تعریف Θ"], 0.5]] },
    { kind: "written", id: "3b2", pts: 2, slides: "76-85",
      q: ["Multiply A = [2 1; 3 4] by B = [1 2; 0 1] with Strassen's method (slide 82's M₁ … M₇). Write the seven products and C. Then give the recurrence for n × n matrices and its order.", "ماتریس A = [2 1; 3 4] را با روش استراسن (M₁ تا M₇ اسلاید ۸۲) در B = [1 2; 0 1] ضرب کنید. هفت حاصل‌ضرب و C را بنویسید. سپس رابطهٔ بازگشتی برای ماتریس‌های n × n و مرتبهٔ آن را بنویسید."],
      model: [
        { mono: `${e3S.m.map((v, i) => `M${i + 1} = ${v}`).join("   ")}\nC00 = M1 + M4 − M5 + M7 = ${e3S.c[0]}    C01 = M3 + M5 = ${e3S.c[1]}\nC10 = M2 + M4 = ${e3S.c[2]}              C11 = M1 + M3 − M2 + M6 = ${e3S.c[3]}` },
        { t: [`C = [${e3S.c[0]} ${e3S.c[1]}; ${e3S.c[2]} ${e3S.c[3]}], the same as the ordinary product. T(n) = 7T(n/2) + cn²: a = 7 > bᵏ = 4, so T(n) = Θ(n^log₂7) ≈ Θ(n^2.81).`, `C = [${e3S.c[0]} ${e3S.c[1]}; ${e3S.c[2]} ${e3S.c[3]}]، همان حاصل ضرب معمولی. T(n) = 7T(n/2) + cn²: a = 7 > bᵏ = 4، پس T(n) = Θ(n^log₂7) ≈ Θ(n^2.81).`] },
      ],
      scheme: [[["Seven products", "هفت حاصل‌ضرب"], 1], [["C", "ماتریس C"], 0.5], [["Recurrence and order", "رابطهٔ بازگشتی و مرتبه"], 0.5]] },
    { kind: "written", id: "3b3", pts: 2.5, slides: "125-136",
      q: ["Draw the expression tree of (A + B) * C − D / (E − F) (operands in the leaves, operators inside, slide 136). Write its preorder and postorder.", "درخت عبارت (A + B) * C − D / (E − F) را رسم کنید (عملوندها در برگ‌ها و عملگرها در گره‌های داخلی، اسلاید ۱۳۶). پیمایش پیش‌ترتیب و پس‌ترتیب آن را بنویسید."],
      model: [
        { tree: e3Expr, cap: ["The last operator to apply, the outer −, is the root.", "آخرین عملگری که اعمال می‌شود، یعنی − بیرونی، ریشه است."] },
        { mono: `preorder:  ${traverse(e3Expr, "pre").map((n) => n.key).join(" ")}\npostorder: ${traverse(e3Expr, "post").map((n) => n.key).join(" ")}` },
      ],
      scheme: [[["Correct tree", "درخت درست"], 1.5], [["Preorder", "پیش‌ترتیب"], 0.5], [["Postorder", "پس‌ترتیب"], 0.5]] },
    { kind: "written", id: "3b4", pts: 2, slides: "148-156",
      q: ["Insert 40, 60, 50, 33, 55, 11, 70, 45 into an empty BST. Delete 11 and then 60 (replace a node with two children by its in-order successor). Draw the final tree and write the list Tree Sort (slide 155) would output.", "کلیدهای 40, 60, 50, 33, 55, 11, 70, 45 را در یک BST تهی درج کنید. سپس ۱۱ و بعد ۶۰ را حذف کنید (گرهٔ دارای دو فرزند با جانشین میان‌ترتیبش جایگزین شود). درخت نهایی را رسم کنید و فهرستی را که مرتب‌سازی درختی (اسلاید ۱۵۵) تولید می‌کند بنویسید."],
      model: [
        { tree: e3Bst, cap: ["After the insertions", "پس از درج‌ها"] },
        { tree: e3Del, cap: ["11 is a leaf and is cut. 60 has two children: its successor 70 replaces it.", "۱۱ برگ است و حذف می‌شود. ۶۰ دو فرزند دارد: جانشینش ۷۰ جای آن را می‌گیرد."] },
        { mono: `Tree Sort (inorder): ${list(traverse(e3Del, "in").map((n) => n.key as number))}` },
      ],
      scheme: [[["Correct BST", "BST درست"], 0.75], [["Both deletions", "هر دو حذف"], 1], [["Tree Sort output", "خروجی مرتب‌سازی درختی"], 0.25]] },
    { kind: "written", id: "3b5", pts: 2.5, slides: "159-170",
      q: ["The max heap A = 60, 50, 40, 30, 20, 35, 10, 5 is given. Delete the root twice, writing the array after each deletion, then insert 55 and draw the final heap.", "هرم بیشینهٔ A = 60, 50, 40, 30, 20, 35, 10, 5 داده شده است. دو بار ریشه را حذف کنید و آرایه را پس از هر حذف بنویسید؛ سپس ۵۵ را درج کنید و هرم نهایی را رسم کنید."],
      model: [
        { mono: `delete 60:  ${list(e3Del1.slice(1))}\ndelete 50:  ${list(e3Del2.slice(1))}\ninsert 55:  ${list(e3Ins.slice(1))}` },
        { tree: heapTree(e3Ins), cap: ["Each deletion moves the last key to the root and sifts it down; 55 enters at the next free slot and sifts up.", "در هر حذف، آخرین کلید به ریشه می‌رود و پایین می‌آید؛ ۵۵ در اولین خانهٔ خالی قرار می‌گیرد و بالا می‌رود."] },
      ],
      scheme: [[["First deletion", "حذف اول"], 0.75], [["Second deletion", "حذف دوم"], 0.75], [["Insertion of 55", "درج ۵۵"], 1]] },
    { kind: "written", id: "3b6", pts: 2.5, slides: "178-196",
      q: ["Insert 10, 30, 20, 40, 50, 35, 33 in this order into an empty AVL tree. Name every rotation (slide 179's names) and the node where it happens, and draw the final tree.", "کلیدهای 10, 30, 20, 40, 50, 35, 33 را به همین ترتیب در یک درخت AVL تهی درج کنید. هر چرخش را با نام اسلاید ۱۷۹ و گرهی که در آن رخ می‌دهد بنویسید و درخت نهایی را رسم کنید."],
      model: [{ t: rotLines(e3Avl.rots) }, { tree: e3Avl.root, cap: ["Final tree", "درخت نهایی"] }],
      scheme: [[["Each rotation named and placed (0.5 each)", "نام و محل هر چرخش (هر کدام ۰٫۵)"], 1.5], [["Correct final tree", "درخت نهایی درست"], 1]] },
    { kind: "written", id: "3b7", pts: 2, slides: "198-209",
      q: ["Build the Huffman tree for the table below (smaller weight on the left, left edge = 0). Write every code, Σ weight × length, and the code of the word “rest”.", "درخت هافمن جدول زیر را بسازید (وزن کمتر در چپ، یال چپ = ۰). کد هر حرف، Σ فراوانی × طول کد و کد کلمهٔ «rest» را بنویسید."],
      code: e3Huf.map(([c, w]) => `${c}:${w}`).join("   "),
      model: [
        { tree: e3H.tree, cap: e3H.cap },
        { mono: `${[...e3H.codes].sort().map(([c, x]) => `${c} = ${x}`).join("   ")}\nΣ weight × length = ${e3H.bits}\nrest = ${encode(e3H.codes, "rest")}` },
      ],
      scheme: [[["Correct tree", "درخت درست"], 1], [["Codes and total", "کدها و مجموع"], 0.5], [["Code of “rest”", "کد «rest»"], 0.5]] },
  ],
};

export const EXAMS: Exam[] = [exam1, exam2, exam3];
export const examPoints = (e: Exam) => [...e.a, ...e.b].reduce((t, q) => t + q.pts, 0);

// In Persian, a formula inside RTL text gets reordered ("(A + B) * C" shows as "C * (A + B)"), so the page isolates each Latin run as LTR.
const RUN = /[A-Za-z0-9([⌊Θ][^\u0600-\u06FF\u200c،؛\n]*[A-Za-z0-9²³ⁿᵏ)\]⌋]/g;
const count = (s: string, re: RegExp) => (s.match(re) ?? []).length;
/** [start, end) of each LTR run; a bracket that belongs to the Persian sentence around it is left outside. */
export function ltrRuns(s: string): [number, number][] {
  return [...s.matchAll(RUN)].map((m) => {
    let a = m.index, b = a + m[0].length;
    const open = () => count(s.slice(a, b), /[([⌊]/g), close = () => count(s.slice(a, b), /[)\]⌋]/g);
    while (close() > open() && /[)\]⌋]/.test(s[b - 1])) b--;
    while (open() > close() && /[([⌊]/.test(s[a])) a++;
    return [a, b] as [number, number];
  });
}
