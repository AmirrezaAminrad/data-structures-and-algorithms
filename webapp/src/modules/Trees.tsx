import { useMemo, useState } from "react";
import { Button, Callout, ModuleHeader, Panel, Section, Segmented, Stat } from "../components/ui";
import { PlayerBar, TreeSvg, usePlayer } from "../components/viz";
import { useLang } from "../lib/i18n";
import { C, getModule } from "../lib/theme";
import { huffmanDecode, huffmanFromWeights, treeCodes } from "../lib/text";
import { evalExpr, height, keys, node, parseExpr, rebuild, size, toArray, traverse, type Order, type TNode } from "../lib/trees";
import { HuffTree } from "./widgets/ProjectLabs";

/* ───────────── general tree terminology (slides 114-117) ───────────── */

interface GNode { key: string; kids: GNode[] }
const g = (key: string, ...kids: GNode[]): GNode => ({ key, kids });
const SLIDE_TREE = g("A", g("B", g("E", g("K"), g("L")), g("F")), g("C", g("G")), g("D", g("H", g("M")), g("I"), g("J")));

function layoutG(root: GNode) {
  const pts: { n: GNode; x: number; d: number; parent?: GNode }[] = [];
  let leaf = 0;
  const walk = (n: GNode, d: number, parent?: GNode): number => {
    const me = { n, x: 0, d, parent };
    pts.push(me);
    me.x = n.kids.length ? n.kids.map((k) => walk(k, d + 1, n)).reduce((a, b) => a + b) / n.kids.length : leaf++;
    return me.x;
  };
  walk(root, 0);
  return { pts, leaves: leaf };
}

/** Left-child, right-sibling: any tree becomes a binary tree. */
function toBinary(n: GNode, siblings: GNode[] = []): TNode {
  return node(n.key, n.kids.length ? toBinary(n.kids[0], n.kids.slice(1)) : null, siblings.length ? toBinary(siblings[0], siblings.slice(1)) : null);
}

function Terminology() {
  const { L } = useLang();
  const { pts, leaves } = useMemo(() => layoutG(SLIDE_TREE), []);
  const [sel, setSel] = useState("D");
  const me = pts.find((p) => p.n.key === sel)!;
  const ancestors: string[] = [];
  for (let p = me.parent; p; p = pts.find((q) => q.n === p)!.parent) ancestors.push(p.key);
  const siblings = me.parent ? me.parent.kids.map((k) => k.key).filter((k) => k !== sel) : [];
  const W = 520, dx = W / leaves, dy = 62;
  const X = (x: number) => dx / 2 + x * dx, Y = (d: number) => 24 + d * dy;
  return (
    <Panel title={L("Click a node", "روی یک گره کلیک کنید")}>
      <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        <svg viewBox={`0 0 ${W} ${Y(3) + 26}`} className="w-full">
          {pts.map((p) => p.parent && <line key={"e" + p.n.key} x1={X(pts.find((q) => q.n === p.parent)!.x)} y1={Y(p.d - 1)} x2={X(p.x)} y2={Y(p.d)} stroke={C.line} strokeWidth={2} />)}
          {pts.map((p) => {
            const tone = p.n.key === sel ? C.cur : ancestors.includes(p.n.key) ? C.compare : siblings.includes(p.n.key) ? C.pivot : me.n.kids.some((k) => k.key === p.n.key) ? C.done : undefined;
            return (
              <g key={p.n.key} onClick={() => setSel(p.n.key)} role="button" tabIndex={0} aria-label={p.n.key} aria-pressed={p.n.key === sel}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setSel(p.n.key))} className="cursor-pointer">
                <circle cx={X(p.x)} cy={Y(p.d)} r={17} fill={tone ? tone + "33" : C.raised} stroke={tone ?? C.dim} strokeWidth={tone ? 2.5 : 1.5} />
                <text x={X(p.x)} y={Y(p.d) + 4} textAnchor="middle" fontSize={13} fontWeight={600} fill={C.ink}>{p.n.key}</text>
              </g>
            );
          })}
        </svg>
        <div className="grid grid-cols-2 gap-2 text-sm">
          <Stat label={L("Degree", "درجه")} value={me.n.kids.length} sub={L("number of subtrees", "تعداد زیردرخت‌ها")} color={C.cur} />
          <Stat label={L("Level", "سطح")} value={me.d + 1} sub={L("root is level 1", "ریشه سطح ۱ است")} />
          <Stat label={L("Parent", "والد")} value={me.parent?.key ?? "–"} color={C.compare} />
          <Stat label={L("Children", "فرزندان")} value={me.n.kids.map((k) => k.key).join(" ") || L("leaf", "برگ")} color={C.done} />
          <Stat label={L("Siblings", "همزادها")} value={siblings.join(" ") || "–"} color={C.pivot} />
          <Stat label={L("Ancestors", "اجداد")} value={ancestors.join(" ") || "–"} color={C.compare} />
        </div>
      </div>
      <p className="mt-3 text-xs text-dim">
        {L("Degree of the tree = largest node degree = 3. Height (depth) = largest level = 4. Leaves (degree 0): K, L, F, G, M, I, J.", "درجهٔ درخت = بیشترین درجهٔ گره‌ها = ۳. ارتفاع (عمق) = بیشترین سطح = ۴. برگ‌ها (درجهٔ صفر): K، L، F، G، M، I، J.")}
      </p>
      <div className="mt-4 border-t border-line pt-4">
        <div className="mb-2 text-xs font-semibold text-dim">{L("The same tree as a binary tree (left child, right sibling)", "همین درخت به‌صورت دودویی (فرزند چپ، همزاد راست)")}</div>
        <TreeSvg root={toBinary(SLIDE_TREE)} r={14} fill={(n) => (n.key === sel ? C.cur : undefined)} />
      </div>
    </Panel>
  );
}

/* ───────────── sample binary trees ───────────── */

const TREES: Record<string, { t: TNode; name: [string, string] }> = {
  slides: { t: rebuild("HDIBEAFJCG", "ABDHIECFJG", "pre")!, name: ["Slide 127", "اسلاید ۱۲۷"] },
  complete: { t: rebuild("HDIBJEAFCG", "ABDHIEJCFG", "pre")!, name: ["Complete", "کامل"] },
  skewed: { t: node("A", null, node("B", null, node("C", null, node("D", null, node("E"))))), name: ["Skewed", "مورب"] },
  expr: { t: parseExpr("A+(B-C)*D^(E*F)"), name: ["Expression", "عبارت"] },
};
type TreeId = keyof typeof TREES;

function Representation() {
  const { L, tx } = useLang();
  const mod = getModule("trees");
  const [id, setId] = useState<TreeId>("complete");
  const t = TREES[id].t;
  const arr = toArray(t);
  const n = size(t), used = arr.length - 1;
  const [hover, setHover] = useState<number | null>(null);
  return (
    <Panel title={L("Sequential (array) representation", "نمایش ترتیبی (آرایه‌ای)")}
      right={<Segmented value={id} onChange={setId} color={mod.hex} options={(["complete", "slides", "skewed"] as TreeId[]).map((k) => ({ value: k, label: tx(TREES[k].name) }))} />}>
      <TreeSvg root={t} r={15} onHover={(nd) => setHover(nd ? arr.indexOf(nd) : null)} fill={(nd) => (hover !== null && arr[hover] === nd ? mod.hex : hover !== null && (arr[2 * hover] === nd || arr[2 * hover + 1] === nd) ? C.done : undefined)} />
      <div className="mt-4" onMouseLeave={() => setHover(null)}>
        <div dir="ltr" className="flex flex-wrap gap-1">
          {arr.slice(1).map((nd, k) => (
            <div key={k} onMouseEnter={() => setHover(k + 1)} className="flex flex-col items-center">
              <div className="flex h-9 w-9 items-center justify-center rounded-md border font-mono text-sm"
                style={{ borderColor: hover === k + 1 ? mod.hex : hover !== null && (k + 1 === 2 * hover || k + 1 === 2 * hover + 1) ? C.done : C.line, background: nd ? C.raised : "transparent", color: nd ? C.ink : C.dim }}>
                {nd ? nd.key : "·"}
              </div>
              <span className="font-mono text-[10px] text-dim">{k + 1}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3">
        <Stat label={L("Nodes", "گره‌ها")} value={n} />
        <Stat label={L("Array slots", "خانه‌های آرایه")} value={used} sub={L(`${used - n} wasted`, `${used - n} خانهٔ هدررفته`)} color={used > n ? C.swap : C.done} />
        <Stat label={L("Height", "ارتفاع")} value={height(t)} sub={<span dir="ltr">⌊log₂ n⌋ + 1 = {Math.floor(Math.log2(n)) + 1}</span>} />
      </div>
      <p className="mt-2 text-xs text-dim">{L("Hover a slot or a node: node i has its children at 2i and 2i + 1 and its parent at ⌊i/2⌋. Perfect for complete trees; a skewed tree of n nodes needs 2ⁿ − 1 slots.", "نشانگر را روی یک خانه یا گره ببرید: فرزندان گره i در 2i و 2i + 1 و والدش در ⌊i/2⌋ است. برای درخت کامل عالی است؛ درخت مورب با n گره به 2ⁿ − 1 خانه نیاز دارد.")}</p>
    </Panel>
  );
}

const ORDER_NAMES: Record<Order, [string, string]> = {
  pre: ["Preorder (VLR)", "پیش‌ترتیب (VLR)"],
  in: ["Inorder (LVR)", "میان‌ترتیب (LVR)"],
  post: ["Postorder (LRV)", "پس‌ترتیب (LRV)"],
  level: ["Level order", "سطحی"],
};

function Traversals() {
  const { L, tx } = useLang();
  const mod = getModule("trees");
  const [id, setId] = useState<TreeId>("slides");
  const [order, setOrder] = useState<Order>("in");
  const t = TREES[id].t;
  const seq = useMemo(() => traverse(t, order), [t, order]);
  const steps = useMemo(() => Array.from({ length: seq.length + 1 }, (_, i) => i), [seq]);
  const p = usePlayer(steps, 2);
  const visited = seq.slice(0, p.f);
  return (
    <Panel title={L("Traversals", "پیمایش‌ها")} right={<Segmented value={id} onChange={setId} color={mod.hex} options={(["slides", "complete", "expr"] as TreeId[]).map((k) => ({ value: k, label: tx(TREES[k].name) }))} />}>
      <Segmented value={order} onChange={setOrder} color={mod.hex} options={(Object.keys(ORDER_NAMES) as Order[]).map((o) => ({ value: o, label: tx(ORDER_NAMES[o]) }))} />
      <div className="mt-4">
        <TreeSvg root={t} fill={(n) => (n === visited.at(-1) ? C.compare : visited.includes(n) ? C.done : undefined)} note={(n) => (visited.includes(n) ? String(visited.indexOf(n) + 1) : undefined)} />
      </div>
      <div dir="ltr" className="mt-3 min-h-8 font-mono text-lg tracking-widest text-ink">
        {visited.map((n) => n.key).join(" ")}
        <span className="text-dim">{seq.slice(p.f).map(() => " _").join("")}</span>
      </div>
      <div className="mt-3"><PlayerBar p={p} color={mod.hex} maxSpeed={8} /></div>
    </Panel>
  );
}

function Rebuild() {
  const { L } = useLang();
  const mod = getModule("trees");
  const [ino, setIno] = useState("DBHEAIFJCG"); // slide 132
  const [other, setOther] = useState("ABDEHCFIJG");
  const [kind, setKind] = useState<"pre" | "post">("pre");
  let t: TNode | null = null, err = "";
  try {
    t = rebuild(ino.trim().toUpperCase(), other.trim().toUpperCase(), kind);
  } catch (e) {
    const m = (e as Error).message;
    err = m === "length" ? L("The two traversals must have the same length.", "دو پیمایش باید هم‌طول باشند.") : m === "duplicate" ? L("Use distinct letters.", "از حروف متمایز استفاده کنید.") : L("These two traversals cannot come from the same tree.", "این دو پیمایش نمی‌توانند متعلق به یک درخت باشند.");
  }
  const field = (v: string, set: (s: string) => void, label: string) => (
    <label className="block flex-1">
      <span className="mb-1 block text-xs text-mute">{label}</span>
      <input dir="ltr" value={v} onChange={(e) => set(e.target.value)} className="w-full rounded-lg border border-line bg-bg/60 px-3 py-1.5 font-mono text-sm tracking-widest text-ink outline-none focus:border-dim" />
    </label>
  );
  return (
    <Panel title={L("Rebuild a tree from two traversals", "ساختن درخت از روی دو پیمایش")}
      right={<Segmented value={kind} onChange={setKind} color={mod.hex} options={[{ value: "pre", label: L("in + pre", "میان + پیش") }, { value: "post", label: L("in + post", "میان + پس") }]} />}>
      <div className="flex flex-wrap gap-3">
        {field(ino, setIno, L("Inorder", "میان‌ترتیب"))}
        {field(other, setOther, kind === "pre" ? L("Preorder", "پیش‌ترتیب") : L("Postorder", "پس‌ترتیب"))}
      </div>
      <div className="mt-4">{err ? <p className="text-sm text-bad">{err}</p> : <TreeSvg root={t} />}</div>
      {t && (
        <p dir="ltr" className="mt-2 text-center font-mono text-xs text-dim">
          pre {keys(traverse(t, "pre"))} · post {keys(traverse(t, "post"))} · level {keys(traverse(t, "level"))}
        </p>
      )}
      <p className="mt-2 text-xs text-dim">{L("The pre-order's first letter (post-order's last) is the root; its position in the in-order splits the rest into left and right subtrees. Repeat.", "اولین حرف پیش‌ترتیب (آخرین حرف پس‌ترتیب) ریشه است؛ جایگاهش در میان‌ترتیب بقیه را به زیردرخت چپ و راست تقسیم می‌کند. همین را تکرار کنید.")}</p>
    </Panel>
  );
}

function ExprTree() {
  const { L } = useLang();
  const [src, setSrc] = useState("A+(B-C)*D^(E*F)"); // slide 136
  let t: TNode | null = null, err = "";
  try {
    t = parseExpr(src);
  } catch {
    err = L("Not a valid expression. Use letters or whole numbers with + − * / ^ and parentheses.", "عبارت معتبر نیست. از حروف یا اعداد صحیح با + − * / ^ و پرانتز استفاده کنید.");
  }
  const v = t ? evalExpr(t) : null;
  return (
    <Panel title={L("Expression trees", "درخت عبارت محاسباتی")}>
      <input dir="ltr" value={src} onChange={(e) => setSrc(e.target.value)} className="w-full rounded-lg border border-line bg-bg/60 px-3 py-1.5 font-mono text-sm text-ink outline-none focus:border-dim" />
      <div className="mt-4">{err ? <p className="text-sm text-bad">{err}</p> : <TreeSvg root={t} fill={(n) => (n.left ? C.pivot : undefined)} />}</div>
      {t && (
        <div dir="ltr" className="mt-3 grid gap-2 font-mono text-sm sm:grid-cols-2">
          <div><span className="text-dim">prefix  </span><span className="text-ink">{traverse(t, "pre").map((n) => n.key).join(" ")}</span></div>
          <div><span className="text-dim">postfix </span><span className="text-ink">{traverse(t, "post").map((n) => n.key).join(" ")}</span></div>
          <div><span className="text-dim">infix   </span><span className="text-ink">{traverse(t, "in").map((n) => n.key).join(" ")}</span></div>
          {v !== null && <div><span className="text-dim">value   </span><span style={{ color: C.done }}>{Number.isInteger(v) ? v : v.toFixed(4)}</span></div>}
        </div>
      )}
      <p className="mt-2 text-xs text-dim">{L("Operators are internal nodes, operands are leaves: a strictly binary tree. Its postfix form is exactly what the stack evaluator in chapter 4 consumes.", "عملگرها گره‌های داخلی و عملوندها برگ‌ها هستند: یک درخت دودویی محض. شکل پسوندی آن دقیقاً همان چیزی است که ارزیاب پشته‌ای فصل ۴ می‌خواند.")}</p>
    </Panel>
  );
}

/* ───────────── Huffman codes as an application of binary trees (slides 198-209) ───────────── */

const HUFF_PRESETS: { name: [string, string]; table: string; word: string; note?: [string, string] }[] = [
  { name: ["Slides 199-201", "اسلایدهای ۱۹۹ تا ۲۰۱"], table: "A:22 B:5 C:11 D:19 E:2 F:11 G:25 H:5", word: "BAD",
    note: ["Slide 201 merges the tie C = F = 11 with F on the left, so there F = 010 and C = 011; here C comes first. Every other code, and every length, matches the slide.", "اسلاید ۲۰۱ در تساوی C = F = 11، گره F را در چپ می‌گذارد، پس آنجا F = 010 و C = 011 است؛ اینجا C اول می‌آید. بقیهٔ کدها و همهٔ طول‌ها با اسلاید یکی است."] },
  { name: ["Slides 203-204", "اسلایدهای ۲۰۳ و ۲۰۴"], table: "a:16 b:5 c:12 d:17 e:10 f:25", word: "face" },
  { name: ["Slide 205", "اسلاید ۲۰۵"], table: "A:13 B:4 C:3", word: "AABAABAACAABAACACABA" },
  { name: ["Slides 206, 208", "اسلایدهای ۲۰۶ و ۲۰۸"], table: "a:1 b:1 c:2 d:3 e:5 f:8 g:13 h:21", word: "bag" },
  { name: ["Exercise 207", "تمرین ۲۰۷"], table: "a:0.05 b:0.1 c:0.25 d:0.28 e:0.32", word: "cab" },
  { name: ["Exercise 209", "تمرین ۲۰۹"], table: "r:12 e:8 u:5 t:1 p:10 o:14 m:3 c:7", word: "computer" },
];

/** "A:22 B:5 …" → weights in the given order, or an error key. */
function parseWeights(src: string): [string, number][] | "syntax" | "duplicate" {
  const out: [string, number][] = [];
  for (const tok of src.split(/[\s,،]+/).filter(Boolean)) {
    const m = /^(\S)[:=](\d+(?:\.\d+)?)$/.exec(tok);
    if (!m || !(Number(m[2]) > 0)) return "syntax";
    if (out.some(([s]) => s === m[1])) return "duplicate";
    out.push([m[1], Number(m[2])]);
  }
  return out.length >= 2 && out.length <= 26 ? out : "syntax";
}

function HuffmanCourse() {
  const { L, tx } = useLang();
  const mod = getModule("trees");
  const [table, setTable] = useState(HUFF_PRESETS[0].table);
  const [word, setWord] = useState(HUFF_PRESETS[0].word);
  const w = parseWeights(table);
  const h = typeof w === "string" ? null : huffmanFromWeights(w);
  const codes = h ? treeCodes(h.root) : new Map<string, string>();
  const note = HUFF_PRESETS.find((p) => p.table === table)?.note;
  const total = h ? [...h.freq].reduce((t, [s, f]) => t + f * codes.get(s)!.length, 0) : 0;
  // a word made only of 0s and 1s is decoded; anything else is encoded
  let out = "", outErr = false;
  if (h && word) {
    const bits = word.replace(/\s+/g, ""); // the encoded output above has spaces between codes
    if (/^[01]+$/.test(bits) && ![...word].every((c) => codes.has(c))) {
      try { out = huffmanDecode(bits, codes); } catch { outErr = true; }
    } else if ([...word].every((c) => codes.has(c))) out = [...word].map((c) => codes.get(c)).join(" ");
    else outErr = true;
  }
  const field = "w-full rounded-lg border border-line bg-bg/60 px-3 py-1.5 font-mono text-sm text-ink outline-none focus:border-dim";
  return (
    <Panel title={L("Huffman tree from a weight table", "درخت هافمن از روی جدول فراوانی")}>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {HUFF_PRESETS.map((p) => (
          <Button key={p.name[0]} active={p.table === table} onClick={() => (setTable(p.table), setWord(p.word))}>{tx(p.name)}</Button>
        ))}
      </div>
      <label className="block">
        <span className="mb-1 block text-xs text-mute">{L("Symbol:weight pairs", "زوج‌های نماد:فراوانی")}</span>
        <input dir="ltr" value={table} onChange={(e) => setTable(e.target.value)} className={field} />
      </label>
      {typeof w === "string" && <p className="mt-2 text-sm text-bad">{w === "duplicate" ? L("Each symbol may appear only once.", "هر نماد فقط یک بار می‌تواند بیاید.") : L("Write 2 to 26 pairs like A:22 B:5, one character per symbol, positive weights.", "بین ۲ تا ۲۶ زوج مثل A:22 B:5 بنویسید: هر نماد یک نویسه و فراوانی مثبت.")}</p>}
      {h?.root && (
        <div className="mt-4 grid gap-5 lg:grid-cols-[1.6fr_1fr]">
          <HuffTree root={h.root} color={mod.hex} />
          <div>
            <table dir="ltr" className="w-full font-mono text-sm">
              <thead><tr className="text-xs text-dim"><th className="text-start">sym</th><th className="text-end">{L("weight", "فراوانی")}</th><th className="text-end">{L("code", "کد")}</th></tr></thead>
              <tbody>
                {[...h.freq].map(([s, f]) => (
                  <tr key={s}><td className="border-t border-line py-0.5 text-ink">{s}</td><td className="border-t border-line text-end text-mute">{f}</td><td className="border-t border-line text-end" style={{ color: mod.hex }}>{codes.get(s)}</td></tr>
                ))}
              </tbody>
            </table>
            <p dir="ltr" className="mt-2 text-xs text-dim">Σ weight × length = {+total.toFixed(4)}</p>
            {note && <p className="mt-2 text-xs text-warn">{tx(note)}</p>}
          </div>
        </div>
      )}
      <label className="mt-4 block">
        <span className="mb-1 block text-xs text-mute">{L("Encode a word, or decode a string of 0s and 1s", "یک کلمه را رمز کنید، یا رشته‌ای از ۰ و ۱ را رمزگشایی کنید")}</span>
        <input dir="ltr" value={word} onChange={(e) => setWord(e.target.value.trim())} className={field} />
      </label>
      <p dir="ltr" className="mt-2 min-h-5 break-all font-mono text-sm" style={{ color: outErr ? undefined : C.done }}>
        {outErr ? <span className="text-bad">{L("Uses a symbol outside the table, or the bits do not end on a code.", "نمادی بیرون از جدول دارد، یا بیت‌ها روی یک کد تمام نمی‌شوند.")}</span> : out}
      </p>
      <p className="mt-2 text-xs text-dim">{L("Merge the two lightest trees, lighter one on the left, until one tree remains; then label every left edge 0 and every right edge 1 and read each code from the root down. Equal weights can be merged in either order: the bits change, the code lengths and the total do not.", "دو درخت سبک‌تر را با هم ادغام کنید، سبک‌تر در سمت چپ، تا یک درخت باقی بماند؛ سپس هر یال چپ را ۰ و هر یال راست را ۱ بنامید و کد هر نماد را از ریشه به پایین بخوانید. وزن‌های برابر را می‌توان به هر ترتیبی ادغام کرد: بیت‌ها عوض می‌شوند ولی طول کدها و مجموع نه.")}</p>
    </Panel>
  );
}

export default function Trees() {
  const mod = getModule("trees");
  const { L } = useLang();
  return (
    <div>
      <ModuleHeader mod={mod}>
        {L(
          "Linked lists are good for linear relations, but not every relation is linear. A tree is a root plus disjoint subtrees; a binary tree is either empty or a root with a left and a right binary subtree.",
          "لیست‌های پیوندی برای روابط خطی مناسب‌اند، اما همهٔ روابط خطی نیستند. درخت یک ریشه به‌علاوهٔ زیردرخت‌های مجزاست؛ درخت دودویی یا تهی است یا یک ریشه با زیردرخت دودویی چپ و راست.",
        )}
      </ModuleHeader>
      <Section mod={mod} num="5.1" title={L("Tree vocabulary", "اصطلاحات درخت")}>
        <Terminology />
      </Section>
      <Section mod={mod} num="5.2" title={L("Binary trees in memory", "نمایش درخت دودویی در حافظه")}
        lead={L("Two representations: an array indexed by position (compact for complete trees) or linked nodes with left and right pointers (fits any shape).", "دو روش نمایش: آرایه‌ای که بر اساس جایگاه اندیس‌گذاری شده (برای درخت کامل فشرده است) یا گره‌های پیوندی با اشاره‌گر چپ و راست (برای هر شکلی مناسب است).")}>
        <Representation />
        <Callout title={L("Counting facts", "چند واقعیت شمارشی")} tone="idea">
          {L("Level i holds at most 2^(i−1) nodes; a binary tree of depth k holds at most 2ᵏ − 1. A complete binary tree with n nodes has depth ⌊log₂ n⌋ + 1, the reason heaps and balanced trees cost O(log n).", "سطح i حداکثر 2^(i−1) گره دارد؛ درخت دودویی با عمق k حداکثر 2ᵏ − 1 گره دارد. درخت دودویی کامل با n گره عمقی برابر ⌊log₂ n⌋ + 1 دارد و دلیل O(log n) بودن هرم و درخت‌های متوازن همین است.")}
        </Callout>
      </Section>
      <Section mod={mod} num="5.3" title={L("Traversals", "پیمایش درخت دودویی")}
        lead={L("Visit every node once. The three depth-first orders differ only in when the root (V) is visited relative to its left (L) and right (R) subtrees; level order uses a queue instead of recursion.", "هر گره را یک بار ملاقات کن. سه پیمایش عمقی فقط در زمان ملاقات ریشه (V) نسبت به زیردرخت چپ (L) و راست (R) فرق دارند؛ پیمایش سطحی به‌جای بازگشت از صف استفاده می‌کند.")}>
        <Traversals />
        <Rebuild />
      </Section>
      <Section mod={mod} num="5.4" title={L("Expression trees", "نمایش عبارت محاسباتی با درخت دودویی")}>
        <ExprTree />
      </Section>
      <Section mod={mod} num="5.5" title={L("An application: Huffman codes", "کاربردی از درخت‌های دودویی: کد هافمن")}
        lead={L(
          "Characters sit at the leaves of a binary tree built from their frequencies, so frequent characters get short codes. Because no character is an internal node, no code is a prefix of another, and a bit stream decodes without separators. Project 09 applies the same greedy to whole files.",
          "نویسه‌ها در برگ‌های یک درخت دودویی قرار می‌گیرند که از روی فراوانی‌شان ساخته شده، پس نویسه‌های پرتکرار کد کوتاه می‌گیرند. چون هیچ نویسه‌ای گرهٔ داخلی نیست، هیچ کدی پیشوند کد دیگر نیست و جریان بیت بدون جداکننده رمزگشایی می‌شود. پروژهٔ ۰۹ همین روش حریصانه را روی کل فایل‌ها اجرا می‌کند.",
        )}>
        <HuffmanCourse />
      </Section>
    </div>
  );
}
