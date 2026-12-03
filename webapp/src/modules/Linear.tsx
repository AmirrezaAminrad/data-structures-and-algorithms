import { useId, useMemo, useRef, useState } from "react";
import { Button, Callout, ModuleHeader, Panel, Section, Segmented, Slider, Stat } from "../components/ui";
import { Cells, CodeBlock, KeyInput, PlayerBar, useGlide, usePlayer } from "../components/viz";
import { useLang } from "../lib/i18n";
import { C, getModule } from "../lib/theme";
import { cn } from "../utils/cn";

/* ───────────── array addressing (slide 98) ───────────── */

function Addressing() {
  const { L } = useLang();
  const mod = getModule("linear");
  // slide 98's names: a = address of the first element, b = bytes per element, s = first index
  const [a, setA] = useState(1000), [b, setB] = useState(4), [s, setS] = useState(1), [cols, setCols] = useState(3), [i, setI] = useState(2), [j, setJ] = useState(3);
  const [major, setMajor] = useState<"row" | "col">("row");
  const rows = 2;
  const r = i - s, c = j - s; // offsets from the first row / column
  const at = major === "row" ? r * cols + c : c * rows + r; // elements stored before A[i][j]
  const pos = (k: number) => (major === "row" ? k : (k % cols) * rows + Math.floor(k / cols)); // storage slot of grid cell k
  return (
    <Panel title={L("Where does an array element live?", "عنصر آرایه کجای حافظه است؟")}
      right={<Segmented value={major} onChange={setMajor} color={mod.hex} options={[{ value: "row", label: L("row-major", "سطری") }, { value: "col", label: L("column-major", "ستونی") }]} />}>
      <div className="grid gap-4 sm:grid-cols-3">
        <Slider label={L("a: address of the first element", "a: آدرس اولین عنصر")} value={a} min={0} max={4000} step={100} onChange={setA} color={mod.hex} />
        <Slider label={L("b: bytes per element", "b: بایت هر عنصر")} value={b} min={1} max={8} onChange={setB} color={mod.hex} />
        <Slider label={L("s: first index", "s: اندیس شروع")} value={s} min={0} max={1} onChange={(v) => (setS(v), setI(i - s + v), setJ(j - s + v))} color={mod.hex} />
        <Slider label={L("columns", "ستون‌ها")} value={cols} min={2} max={6} onChange={(v) => (setCols(v), setJ(Math.min(j, v - 1 + s)))} color={mod.hex} />
        <Slider label="i" value={i} min={s} max={rows - 1 + s} onChange={setI} color={C.compare} />
        <Slider label="j" value={j} min={s} max={cols - 1 + s} onChange={setJ} color={C.compare} />
      </div>
      <div dir="ltr" className="mt-4 inline-grid gap-1" style={{ gridTemplateColumns: `repeat(${cols}, 2.5rem)` }}>
        {Array.from({ length: rows * cols }, (_, k) => (
          <div key={k} className="flex h-9 items-center justify-center rounded border font-mono text-[11px]"
            style={{ borderColor: pos(k) === at ? C.compare : C.line, background: pos(k) === at ? C.compare + "33" : pos(k) < at ? "#3a404d55" : C.raised, color: C.ink }}>
            {Math.floor(k / cols) + s},{(k % cols) + s}
          </div>
        ))}
      </div>
      <div dir="ltr" className="mt-2 flex flex-wrap gap-0.5">
        {Array.from({ length: rows * cols }, (_, k) => (
          <div key={k} className="h-4 w-4 rounded-sm" style={{ background: k === at ? C.compare : k < at ? "#3a404d" : C.line }} title={String(a + k * b)} />
        ))}
      </div>
      <p dir="ltr" className="mt-3 font-mono text-sm text-ink">
        {major === "row" ? <>k = ({i}−{s})·{cols} + ({j}−{s}) = {at}</> : <>k = ({j}−{s})·{rows} + ({i}−{s}) = {at}</>}
        {"  ⇒  "}A[{i}][{j}] {L("occupies", "از")} a + b·k = <span style={{ color: C.compare }}>{a + b * at}</span> … a + b(k+1) − 1 = {a + b * (at + 1) - 1}
      </p>
      <p className="mt-1 text-xs text-dim">{L(
        "Slide 98: in a one-dimensional array starting at index s, element i occupies bytes a + b(i − s) through a + b(i − s + 1) − 1. A matrix is stored as one such array, row after row (row-major) or column after column (column-major); k counts the elements stored before A[i][j].",
        "اسلاید ۹۸: در آرایهٔ یک‌بعدی با اندیس شروع s، عنصر i بایت‌های a + b(i − s) تا a + b(i − s + 1) − 1 را اشغال می‌کند. ماتریس به‌صورت یک چنین آرایه‌ای ذخیره می‌شود، سطر پس از سطر (سطری) یا ستون پس از ستون (ستونی)؛ k تعداد عنصرهایی است که پیش از A[i][j] ذخیره شده‌اند.")}</p>
    </Panel>
  );
}

/* ───────────── stack + postfix evaluation ───────────── */

function StackDemo() {
  const { L } = useLang();
  const mod = getModule("linear");
  const [st, setSt] = useState<number[]>([4, 9]);
  const [msg, setMsg] = useState("");
  const cap = 6;
  return (
    <Panel title={L("Stack: last in, first out", "پشته: آخرین ورودی، اولین خروجی (LIFO)")}>
      <KeyInput placeholder={L("value", "مقدار")} onSubmit={(k) => (st.length < cap ? (setSt([...st, k]), setMsg(`PUSH ${k}`)) : setMsg(L("overflow: the stack is full", "سرریز: پشته پر است")))}>
        {(k) => (
          <>
            <Button disabled={k === null} onClick={() => k !== null && (st.length < cap ? (setSt([...st, k]), setMsg(`PUSH ${k}`)) : setMsg(L("overflow: the stack is full", "سرریز: پشته پر است")))}>PUSH</Button>
            <Button onClick={() => (st.length ? (setMsg(`POP → ${st.at(-1)}`), setSt(st.slice(0, -1))) : setMsg(L("underflow: the stack is empty", "زیرریز: پشته خالی است")))}>POP</Button>
          </>
        )}
      </KeyInput>
      <div className="mt-4 flex items-end gap-6">
        <div dir="ltr" className="flex w-24 flex-col-reverse gap-1 rounded-b-lg border-x-2 border-b-2 border-line p-1.5" style={{ minHeight: cap * 36 + 12 }}>
          {st.map((v, i) => (
            <div key={i} className={cn("pop flex h-8 items-center justify-center rounded font-mono text-sm font-semibold text-ink")} style={{ background: i === st.length - 1 ? mod.hex + "55" : C.raised }}>{v}</div>
          ))}
        </div>
        <div className="space-y-1 text-sm text-mute">
          <div>S.top = <span className="font-mono text-ink">{st.length}</span></div>
          <div className="font-mono text-ink">{msg}</div>
          <div className="text-xs text-dim">{L("PUSH and POP each touch only the top: O(1).", "PUSH و POP فقط با بالای پشته کار دارند: O(1).")}</div>
        </div>
      </div>
    </Panel>
  );
}

interface PfFrame { i: number; stack: number[]; note: string; err?: boolean }

function postfixFrames(expr: string, L: <T>(a: T, b: T) => T): PfFrame[] {
  const toks = expr.trim().split(/\s+/).filter(Boolean);
  const out: PfFrame[] = [{ i: -1, stack: [], note: L("scan left to right", "از چپ به راست بخوان") }];
  const st: number[] = [];
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (/^\d+$/.test(t)) {
      st.push(Number(t));
      out.push({ i, stack: [...st], note: L(`operand ${t}: push`, `عملوند ${t}: PUSH`) });
    } else if ("+-*/".includes(t) && t.length === 1) {
      if (st.length < 2) return [...out, { i, stack: [...st], note: L(`'${t}' needs two operands`, `'${t}' به دو عملوند نیاز دارد`), err: true }];
      const b = st.pop()!, a = st.pop()!;
      const r = t === "+" ? a + b : t === "-" ? a - b : t === "*" ? a * b : Math.trunc(a / b);
      st.push(r);
      out.push({ i, stack: [...st], note: L(`'${t}': pop ${b} and ${a}, push ${a} ${t} ${b} = ${r}`, `'${t}': ${b} و ${a} را POP کن و ${a} ${t} ${b} = ${r} را PUSH کن`) });
    } else return [...out, { i, stack: [...st], note: L(`unknown token '${t}'`, `نماد ناشناخته '${t}'`), err: true }];
  }
  out.push(st.length === 1 ? { i: toks.length, stack: st, note: L(`result: ${st[0]}`, `نتیجه: ${st[0]}`) } : { i: toks.length, stack: st, note: L("leftover operands: not a valid postfix expression", "عملوند اضافه باقی ماند: عبارت پسوندی معتبر نیست"), err: true });
  return out;
}

function Postfix() {
  const { L } = useLang();
  const mod = getModule("linear");
  const [expr, setExpr] = useState("6 2 3 + * 4 -");
  const toks = expr.trim().split(/\s+/).filter(Boolean);
  const frames = useMemo(() => postfixFrames(expr, L), [expr, L]);
  const p = usePlayer(frames, 2);
  return (
    <Panel title={L("Using a stack: evaluating a postfix expression", "کاربرد پشته: محاسبهٔ عبارت پسوندی")} right={<span className="text-xs text-dim">{L("not on the slides", "خارج از اسلایدها")}</span>}>
      <input dir="ltr" value={expr} onChange={(e) => setExpr(e.target.value)} className="w-full rounded-lg border border-line bg-bg/60 px-3 py-1.5 font-mono text-sm text-ink outline-none focus:border-dim" />
      <div dir="ltr" className="mt-3 flex flex-wrap gap-1.5">
        {toks.map((t, i) => (
          <span key={i} className="rounded-md border px-2 py-1 font-mono text-sm" style={{ borderColor: i === p.f.i ? mod.hex : C.line, color: i < p.f.i ? C.dim : C.ink, background: i === p.f.i ? mod.hex + "26" : undefined }}>{t}</span>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-3">
        <span className="text-xs text-dim">{L("stack (top at right):", "پشته (بالا در سمت راست):")}</span>
        <Cells a={p.f.stack} index={false} colorOf={(i) => (i === p.f.stack.length - 1 ? mod.hex : undefined)} />
      </div>
      <p className={cn("mt-2 text-sm", p.f.err ? "text-bad" : "text-mute")}>{p.f.note}</p>
      <div className="mt-3"><PlayerBar p={p} color={mod.hex} maxSpeed={8} /></div>
    </Panel>
  );
}

/* ───────────── circular queue (slides 102-105) ───────────── */

function QueueDemo() {
  const { L } = useLang();
  const mod = getModule("linear");
  const n = 12; // the figure on slide 104: Q[1:12], head = 7, tail = 12
  const [q, setQ] = useState<(number | null)[]>(() => [null, null, null, null, null, null, 15, 6, 9, 8, 4, null]);
  const [head, setHead] = useState(7), [tail, setTail] = useState(12); // 1-based, as in the slides
  const [msg, setMsg] = useState("");
  const count = (tail - head + n) % n;
  const colorOf = (i: number) => (i + 1 === head && count ? C.done : i + 1 === tail ? C.compare : q[i] !== null ? mod.hex : undefined);
  const enqueue = (x: number) => {
    if (head === (tail % n) + 1) return setMsg(L("overflow: the queue is full (Q.head = Q.tail + 1, or Q.head = 1 and Q.tail = Q.size); one slot always stays empty", "سرریز: صف پر است (Q.head = Q.tail + 1، یا Q.head = 1 و Q.tail = Q.size)؛ همیشه یک خانه خالی می‌ماند"));
    const nq = [...q];
    nq[tail - 1] = x;
    setQ(nq);
    setTail(tail === n ? 1 : tail + 1);
    setMsg(`ENQUEUE ${x}`);
  };
  const dequeue = () => {
    if (head === tail) return setMsg(L("underflow: Q.head = Q.tail, the queue is empty", "زیرریز: Q.head = Q.tail، صف خالی است"));
    const x = q[head - 1];
    const nq = [...q];
    nq[head - 1] = null;
    setQ(nq);
    setHead(head === n ? 1 : head + 1);
    setMsg(`DEQUEUE → ${x}`);
  };
  return (
    <Panel title={L("Circular queue Q[1..n]: first in, first out", "صف حلقوی Q[1..n]: اولین ورودی، اولین خروجی (FIFO)")}>
      <KeyInput placeholder={L("value", "مقدار")} onSubmit={enqueue}>
        {(k) => (
          <>
            <Button disabled={k === null} onClick={() => k !== null && enqueue(k)}>ENQUEUE</Button>
            <Button onClick={dequeue}>DEQUEUE</Button>
          </>
        )}
      </KeyInput>
      <div className="mt-4 flex flex-wrap items-center gap-6">
        <QueueRing q={q} head={head} tail={tail} colorOf={colorOf} />
        {/* w-max keeps the head/tail labels under their cells; the row scrolls on narrow screens */}
        <div className="max-w-full overflow-x-auto"><div className="w-max">
          <Cells a={q} base={1} colorOf={colorOf} />
          <div dir="ltr" className="mt-1 flex gap-1">
            {q.map((_, i) => (
              <div key={i} className="w-10 text-center font-mono text-[10px]">
                {i + 1 === head && <span style={{ color: C.done }}>head </span>}
                {i + 1 === tail && <span style={{ color: C.compare }}>tail</span>}
              </div>
            ))}
          </div>
        </div></div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-3">
        <Stat label="Q.head" value={head} color={C.done} />
        <Stat label="Q.tail" value={tail} color={C.compare} sub={L("next free slot", "اولین خانهٔ خالی")} />
        <Stat label={L("items", "تعداد")} value={`${count} / ${n - 1}`} />
      </div>
      <p className="mt-2 font-mono text-sm text-ink">{msg}</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <CodeBlock code={ENQUEUE} />
        <CodeBlock code={DEQUEUE} />
      </div>
    </Panel>
  );
}

// slide 105; the overflow and underflow checks above are the conditions slide 103 states
const ENQUEUE = `ENQUEUE(Q, x)
1  Q[Q.tail] = x
2  if Q.tail == Q.size
3      Q.tail = 1
4  else Q.tail = Q.tail + 1`;
const DEQUEUE = `DEQUEUE(Q)
1  x = Q[Q.head]
2  if Q.head == Q.size
3      Q.head = 1
4  else Q.head = Q.head + 1
5  return x`;

/** The same Q[1..n] bent into a ring, so wrap-around is visible. Slot 1 is at the top, going clockwise. */
function QueueRing({ q, head, tail, colorOf }: { q: (number | null)[]; head: number; tail: number; colorOf: (i: number) => string | undefined }) {
  const n = q.length, c = 90, ro = 74, ri = 44, gap = 1.5;
  const pt = (deg: number, r: number) => [c + r * Math.cos(((deg - 90) * Math.PI) / 180), c + r * Math.sin(((deg - 90) * Math.PI) / 180)];
  const sector = (i: number) => {
    const a0 = (i * 360) / n + gap, a1 = ((i + 1) * 360) / n - gap;
    const [x0, y0] = pt(a0, ro), [x1, y1] = pt(a1, ro), [x2, y2] = pt(a1, ri), [x3, y3] = pt(a0, ri);
    return `M${x0} ${y0}A${ro} ${ro} 0 0 1 ${x1} ${y1}L${x2} ${y2}A${ri} ${ri} 0 0 0 ${x3} ${y3}Z`;
  };
  // needles keep turning the short way round, so 8 → 1 steps forward instead of spinning back
  const spin = useRef({ head: 0, tail: 0 });
  const turn = (prev: number, slot: number) => {
    const to = ((slot - 0.5) * 360) / n;
    return prev + ((((to - prev) % 360) + 540) % 360) - 180;
  };
  spin.current = { head: turn(spin.current.head, head), tail: turn(spin.current.tail, tail) };
  const needle = (deg: number, color: string, label: string, r: number) => (
    <g style={{ transform: `rotate(${deg}deg)`, transformOrigin: `${c}px ${c}px`, transition: "transform 320ms var(--ease-out-quint)" }}>
      <line x1={c} y1={c} x2={c} y2={c - ri + 4} stroke={color} strokeWidth={2} strokeLinecap="round" />
      <circle cx={c} cy={c - ri + 4} r={2.5} fill={color} />
      {/* counter-rotated with the same timing so the label stays upright while the needle turns */}
      <text x={c} y={c - r} dy="0.35em" textAnchor="middle" fontSize={9} fill={color} stroke={C.body} strokeWidth={3} paintOrder="stroke"
        style={{ transform: `rotate(${-deg}deg)`, transformBox: "fill-box", transformOrigin: "center", transition: "transform 320ms var(--ease-out-quint)" }}>{label}</text>
    </g>
  );
  return (
    <svg viewBox="0 0 180 180" width={180} height={180} className="shrink-0" aria-hidden>
      {q.map((v, i) => {
        const col = colorOf(i), [tx, ty] = pt(((i + 0.5) * 360) / n, (ro + ri) / 2), [ix, iy] = pt(((i + 0.5) * 360) / n, ro + 10);
        return (
          <g key={i}>
            <path d={sector(i)} fill={col ? col + "26" : C.raised} stroke={col ?? C.line} strokeWidth={col ? 1.5 : 1} className="transition-[fill,stroke] duration-150" />
            <text x={tx} y={ty} dy="0.35em" textAnchor="middle" fontSize={12} fontWeight={600} fill={v === null ? C.dim : C.ink}>{v ?? "·"}</text>
            <text x={ix} y={iy} dy="0.35em" textAnchor="middle" fontSize={8.5} fill={C.dim}>{i + 1}</text>
          </g>
        );
      })}
      {needle(spin.current.head, C.done, "head", 30)}
      {needle(spin.current.tail, C.compare, "tail", 18)}
    </svg>
  );
}

/* ───────────── doubly linked list (slides 106-113) ───────────── */

/** prev | key | next boxes joined by real pointer arrows; nodes glide when the list changes. */
function ListSvg({ list, tone }: { list: LNode[]; tone: (n: LNode) => string | undefined }) {
  const BW = 96, BH = 34, GAP = 46, X0 = 74, Y = 34, cell = 22;
  const mk = useId().replace(/:/g, "");
  const target = new Map(list.map((n, i) => [String(n.id), [X0 + i * (BW + GAP)]]));
  target.set("$w", [X0 + Math.max(1, list.length) * (BW + GAP)]);
  const at = useGlide(target);
  const born = useRef<Set<string> | null>(null);
  born.current ??= new Set(target.keys());
  const W = at.get("$w")![0], H = Y * 2;
  const x = (n: LNode) => at.get(String(n.id))![0];
  const nil = (x0: number) => <line x1={x0 + 4} y1={Y + BH / 2 - 4} x2={x0 + cell - 4} y2={Y - BH / 2 + 4} stroke={C.dim} strokeWidth={1.2} />;
  return (
    <div dir="ltr" className="overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label={list.map((n) => n.key).join(" ⇄ ") || "NIL"}>
        <defs>
          <marker id={mk} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse" markerUnits="userSpaceOnUse">
            <path d="M1 1.5 9 5 1 8.5" fill="none" stroke={C.mute} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
          </marker>
        </defs>
        <text x={4} y={Y} dy="0.35em" fontSize={11} fill={C.dim}>L.head</text>
        {list.length ? (
          <line x1={48} y1={Y} x2={x(list[0]) - 2} y2={Y} stroke={C.mute} strokeWidth={1.3} markerEnd={`url(#${mk})`} />
        ) : (
          <text x={X0} y={Y} dy="0.35em" fontSize={11} fill={C.dim}>NIL</text>
        )}
        {list.map((n, i) => {
          const x0 = x(n), c = tone(n);
          return (
            <g key={n.id} className={born.current!.has(String(n.id)) ? undefined : "pop-svg"}>
              <rect x={x0} y={Y - BH / 2} width={BW} height={BH} rx={6} fill={C.bg} stroke={c ?? "#4a505e"} strokeWidth={c ? 2 : 1.25} className="transition-[stroke] duration-150" />
              <rect x={x0 + cell} y={Y - BH / 2} width={BW - 2 * cell} height={BH} fill={c ? c + "2e" : C.raised} stroke={c ?? "#4a505e"} strokeWidth={c ? 2 : 1.25} className="transition-[fill,stroke] duration-150" />
              <text x={x0 + BW / 2} y={Y} dy="0.35em" textAnchor="middle" fontSize={13} fontWeight={600} fill={C.ink}>{n.key}</text>
              {i === 0 && nil(x0)}
              {i === list.length - 1 && nil(x0 + BW - cell)}
            </g>
          );
        })}
        {/* pointers go on top: they start from dots inside the prev/next cells */}
        {list.slice(1).map((n, i) => {
          const a = x(list[i]), b = x(n);
          return (
            <g key={"p" + n.id} stroke={C.mute} strokeWidth={1.3} fill={C.mute}>
              {/* next: from the dot in a's next cell to b; prev: from the dot in b's prev cell back to a */}
              <circle cx={a + BW - cell / 2} cy={Y - 6} r={2} stroke="none" />
              <line x1={a + BW - cell / 2} y1={Y - 6} x2={b - 2} y2={Y - 6} markerEnd={`url(#${mk})`} />
              <circle cx={b + cell / 2} cy={Y + 6} r={2} stroke="none" />
              <line x1={b + cell / 2} y1={Y + 6} x2={a + BW + 2} y2={Y + 6} markerEnd={`url(#${mk})`} />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

interface LNode { id: number; key: number }

function ListDemo() {
  const { L } = useLang();
  const [list, setList] = useState<LNode[]>([9, 16, 4, 1].map((key, id) => ({ id, key })));
  const [nextId, setNextId] = useState(4);
  const [hl, setHl] = useState<{ ids: number[]; found?: number }>({ ids: [] });
  const [msg, setMsg] = useState("");
  const search = (k: number) => {
    const ids: number[] = [];
    for (const n of list) {
      ids.push(n.id);
      if (n.key === k) {
        setHl({ ids, found: n.id });
        return setMsg(L(`LIST-SEARCH(L, ${k}): found after ${ids.length} steps`, `LIST-SEARCH(L, ${k}): پس از ${ids.length} گام پیدا شد`));
      }
    }
    setHl({ ids });
    setMsg(L(`LIST-SEARCH(L, ${k}) = NIL after ${ids.length} steps`, `LIST-SEARCH(L, ${k}) = NIL پس از ${ids.length} گام`));
  };
  const prepend = (k: number) => {
    setList([{ id: nextId, key: k }, ...list]);
    setHl({ ids: [], found: nextId });
    setNextId(nextId + 1);
    setMsg(L(`LIST-PREPEND: x.next = L.head, L.head.prev = x, L.head = x: three pointers, O(1)`, `LIST-PREPEND: سه اشاره‌گر عوض می‌شود: x.next = L.head، L.head.prev = x، L.head = x؛ O(1)`));
  };
  const insertAfter = (k: number) => {
    const at = list.findIndex((n) => n.id === hl.found);
    if (at < 0) return setMsg(L("LIST-INSERT(x, y) puts x right after a node y: first find y with LIST-SEARCH", "LIST-INSERT(x, y) عنصر x را بلافاصله پس از گره y قرار می‌دهد: ابتدا y را با LIST-SEARCH پیدا کنید"));
    setList([...list.slice(0, at + 1), { id: nextId, key: k }, ...list.slice(at + 1)]);
    setHl({ ids: [], found: nextId });
    setNextId(nextId + 1);
    setMsg(L(`LIST-INSERT(x, y) with y = ${list[at].key}: x.next = y.next, x.prev = y, y.next.prev = x (if y.next ≠ NIL), y.next = x. O(1)`, `LIST-INSERT(x, y) با y = ${list[at].key}: x.next = y.next، x.prev = y، y.next.prev = x (اگر y.next ≠ NIL)، y.next = x. O(1)`));
  };
  const remove = (k: number) => {
    const at = list.findIndex((n) => n.key === k);
    if (at < 0) return setMsg(L(`${k} is not in the list`, `${k} در لیست نیست`));
    setList(list.filter((_, i) => i !== at));
    setHl({ ids: [] });
    setMsg(L(`LIST-DELETE: x.prev.next = x.next, x.next.prev = x.prev. O(1) once x is known; finding it took ${at + 1} steps`, `LIST-DELETE: x.prev.next = x.next و x.next.prev = x.prev. وقتی x معلوم باشد O(1) است؛ پیدا کردنش ${at + 1} گام طول کشید`));
  };
  return (
    <Panel title={L("Doubly linked list", "لیست دوپیوندی")}>
      <KeyInput placeholder={L("key", "کلید")} onSubmit={search}>
        {(k) => (
          <>
            <Button disabled={k === null} onClick={() => k !== null && search(k)}>LIST-SEARCH</Button>
            <Button disabled={k === null} onClick={() => k !== null && prepend(k)}>LIST-PREPEND</Button>
            <Button disabled={k === null} onClick={() => k !== null && insertAfter(k)}>LIST-INSERT</Button>
            <Button disabled={k === null} onClick={() => k !== null && remove(k)}>LIST-DELETE</Button>
          </>
        )}
      </KeyInput>
      <div className="mt-5">
        <ListSvg list={list} tone={(n) => (n.id === hl.found ? C.done : hl.ids.includes(n.id) ? C.compare : undefined)} />
      </div>
      <p className="mt-3 text-sm text-mute">{msg}</p>
      <div className="mt-2 flex items-center gap-2 text-xs text-dim">
        {L("each node: prev | key | next. LIST-INSERT puts the key right after the green node (the one LIST-SEARCH found, or the last one inserted).", "هر گره: prev | key | next. دکمهٔ LIST-INSERT کلید را بلافاصله پس از گرهٔ سبز قرار می‌دهد (گرهی که LIST-SEARCH پیدا کرده، یا آخرین گرهٔ درج‌شده).")}
      </div>
    </Panel>
  );
}

function ArrayVsList() {
  const { L } = useLang();
  const [n, setN] = useState(1000);
  return (
    <Panel title={L("Insert a new first element", "درج یک عنصر جدید در ابتدا")}>
      <div className="w-56"><Slider label="n" value={n} min={10} max={100000} step={10} onChange={setN} /></div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Stat label={L("Array: shift every item right", "آرایه: همهٔ عناصر یک خانه به راست")} value={n.toLocaleString("en")} sub={L("moves, Θ(n)", "جابه‌جایی، Θ(n)")} color={C.swap} />
        <Stat label={L("Linked list: rewire pointers", "لیست پیوندی: تغییر اشاره‌گرها")} value={3} sub={L("pointer writes, Θ(1)", "نوشتن اشاره‌گر، Θ(1)")} color={C.done} />
      </div>
      <p className="mt-2 text-xs text-dim">{L("The price: a list cannot jump to its k-th element, so binary search is off the table.", "بهای آن: لیست نمی‌تواند مستقیم به عنصر k‌ام برود، پس جستجوی دودویی ممکن نیست.")}</p>
    </Panel>
  );
}

export default function Linear() {
  const mod = getModule("linear");
  const { L } = useLang();
  return (
    <div>
      <ModuleHeader mod={mod}>
        {L(
          "The basic data structures of the course: arrays, stacks, queues and linked lists. They differ in one question: which element does DELETE remove, and how much does it cost to get there?",
          "داده‌ساختارهای مقدماتی درس: آرایه، پشته، صف و لیست پیوندی. تفاوتشان در یک پرسش است: عمل DELETE کدام عنصر را حذف می‌کند و رسیدن به آن چقدر هزینه دارد؟",
        )}
      </ModuleHeader>
      <Section mod={mod} num="4.1" title={L("Arrays and matrices", "آرایه‌ها و ماتریس‌ها")}
        lead={L("An array is one contiguous block, so the address of any element is a formula: random access in O(1).", "آرایه یک بلوک پیوسته از حافظه است، پس آدرس هر عنصر با یک فرمول به دست می‌آید: دسترسی تصادفی در O(1).")}>
        <Addressing />
      </Section>
      <Section mod={mod} num="4.2" title={L("Stacks", "پشته‌ها")}
        lead={L("INSERT is called PUSH and DELETE is called POP; the element removed is always the one inserted most recently.", "عمل INSERT را PUSH و عمل DELETE را POP می‌نامند؛ عنصر حذف‌شده همیشه آخرین عنصر درج‌شده است.")}>
        <div className="grid gap-5 lg:grid-cols-2">
          <StackDemo />
          <Postfix />
        </div>
      </Section>
      <Section mod={mod} num="4.3" title={L("Queues", "صف‌ها")}
        lead={L("ENQUEUE adds at the tail, DEQUEUE removes from the head. In an array of n slots both pointers wrap around, which is why a queue in Q[1..n] holds at most n − 1 items.", "ENQUEUE در انتهای صف درج می‌کند و DEQUEUE از ابتدای آن حذف می‌کند. در آرایه‌ای با n خانه هر دو اشاره‌گر دور می‌زنند و به همین دلیل صف در Q[1..n] حداکثر n − 1 عنصر نگه می‌دارد.")}>
        <QueueDemo />
      </Section>
      <Section mod={mod} num="4.4" title={L("Linked lists", "لیست‌های پیوندی")}
        lead={L("Objects arranged in a line by pointers rather than indices. Insert and delete are pointer surgery; search is still a linear walk.", "اشیائی که با اشاره‌گر (نه اندیس) به ترتیب خطی چیده شده‌اند. درج و حذف فقط جابه‌جایی اشاره‌گرهاست؛ جستجو همچنان پیمایش خطی است.")}>
        <ListDemo />
        <ArrayVsList />
        <Callout title={L("Sentinels (not on the slides)", "نگهبان (خارج از اسلایدها)")} tone="note">
          {L("CLRS also shows a list with a dummy node L.nil linking head and tail into a ring. It removes every 'if x is the head' special case from the code, at the price of one extra node.", "کتاب CLRS لیستی با یک گره ساختگی L.nil هم نشان می‌دهد که ابتدا و انتها را به یک حلقه وصل می‌کند. این کار همهٔ حالت‌های خاص «اگر x ابتدای لیست است» را از کد حذف می‌کند، به بهای یک گره اضافه.")}
        </Callout>
      </Section>
    </div>
  );
}
