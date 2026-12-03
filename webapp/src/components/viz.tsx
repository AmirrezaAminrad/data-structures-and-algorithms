// Shared visualizer pieces: a frame player, array bars, a binary-tree drawer and a number-list input.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as RPointerEvent, type ReactNode } from "react";
import { blend, easeOutQuint, type Layout } from "../lib/glide";
import { useLang } from "../lib/i18n";
import { C } from "../lib/theme";
import type { TNode } from "../lib/trees";
import { cn } from "../utils/cn";
import { ArrowCue, Button, Slider } from "./ui";

/* ───────────── frame player ───────────── */

export interface Player {
  i: number;
  n: number;
  playing: boolean;
  speed: number;
  set: (i: number) => void;
  toggle: () => void;
  setSpeed: (s: number) => void;
}

/** Steps through `frames`; rewinds to frame 0 whenever a new trace arrives. */
export function usePlayer<T>(frames: T[], defaultSpeed = 6): Player & { f: T } {
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(defaultSpeed);
  const [seen, setSeen] = useState(frames);
  if (seen !== frames) {
    // reset during render (React's documented pattern for "state derived from a prop changed")
    setSeen(frames);
    setI(0);
    setPlaying(false);
  }
  const n = frames.length;
  const at = Math.min(i, Math.max(0, n - 1));
  useEffect(() => {
    if (!playing) return;
    if (at >= n - 1) {
      setPlaying(false);
      return;
    }
    const id = setTimeout(() => setI(at + 1), 1000 / speed);
    return () => clearTimeout(id);
  }, [playing, at, n, speed]);
  return {
    i: at,
    n,
    f: frames[at],
    playing,
    speed,
    set: (k) => {
      setPlaying(false);
      setI(Math.max(0, Math.min(n - 1, k)));
    },
    toggle: () => {
      if (at >= n - 1) setI(0);
      setPlaying((p) => !p);
    },
    setSpeed,
  };
}

export function PlayerBar({ p, color = C.cur, maxSpeed = 60, children }: { p: Player; color?: string; maxSpeed?: number; children?: ReactNode }) {
  const { L } = useLang();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button onClick={() => p.set(0)} disabled={p.i === 0} title={L("Reset", "شروع")} label={L("Reset", "شروع")} className="size-9 px-0"><Icon d={ICON.first} /></Button>
      <Button onClick={() => p.set(p.i - 1)} disabled={p.i === 0} title={L("Back one step", "یک گام عقب")} label={L("Back one step", "یک گام عقب")} className="size-9 px-0"><ArrowCue back className="text-base" /></Button>
      <Button variant="primary" color={color} onClick={p.toggle} className="min-w-24">
        <Icon d={p.playing ? ICON.pause : ICON.play} fill />
        {p.playing ? L("Pause", "توقف") : L("Play", "پخش")}
      </Button>
      <Button onClick={() => p.set(p.i + 1)} disabled={p.i >= p.n - 1} title={L("Forward one step", "یک گام جلو")} label={L("Forward one step", "یک گام جلو")} className="size-9 px-0"><ArrowCue className="text-base" /></Button>
      <Button onClick={() => p.set(p.n - 1)} disabled={p.i >= p.n - 1} title={L("Jump to the end", "پرش به پایان")} label={L("Jump to the end", "پرش به پایان")} className="size-9 px-0"><Icon d={ICON.last} /></Button>
      <span className="font-mono text-xs text-dim tabular-nums">
        {p.i + 1} / {p.n}
      </span>
      <div className="ms-auto w-40">
        <Slider label={L("Speed", "سرعت")} value={p.speed} min={1} max={maxSpeed} onChange={p.setSpeed} format={(v) => `${v}/s`} color={color} />
      </div>
      {children}
    </div>
  );
}

/* ───────────── glide: positions that move instead of jump ───────────── */

/**
 * Glides each id from where it was last drawn to its new target; new ids appear in place, gone ids vanish.
 * Restarts only when the positions' content changes (callers may rebuild the map every render).
 */
export function useGlide(target: Layout, ms = 320): Layout {
  const sig = JSON.stringify([...target]);
  const [shown, setShown] = useState(target);
  const drawn = useRef(target);
  useEffect(() => {
    const from = drawn.current;
    if (ms <= 0 || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      drawn.current = target;
      setShown(target);
      return;
    }
    const t0 = performance.now();
    let id = 0;
    // elapsed time, not frame count: rAF pauses in a hidden tab
    const tick = (now: number) => {
      const t = (now - t0) / ms;
      drawn.current = blend(from, target, easeOutQuint(t));
      setShown(drawn.current);
      if (t < 1) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [sig, ms]); // `sig` stands for `target`'s content
  // until the effect's first tick: keep old spots, put new ids at their target, drop removed ids
  return blend(shown, target, 0);
}

/* ───────────── transport icons (16px grid, drawn LTR; mirrored in RTL so "forward" follows reading direction) ───────────── */

const ICON = {
  play: "M5 3.5v9l7.5-4.5z",
  pause: "M4.5 3.5h2.5v9H4.5zM9 3.5h2.5v9H9z",
  first: "M11.5 4 7.5 8l4 4M4.5 4v8",
  last: "M4.5 4l4 4-4 4M11.5 4v8",
};
function Icon({ d, fill }: { d: string; fill?: boolean }) {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden className={fill ? undefined : "rtl:-scale-x-100"}>
      <path d={d} fill={fill ? "currentColor" : "none"} stroke="currentColor" strokeWidth={fill ? 0 : 1.6} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* ───────────── array bars ───────────── */

export function ArrayBars({
  a,
  colorOf,
  labels = true,
  height = 180,
  sub,
  onSet,
}: {
  a: number[];
  colorOf: (i: number) => string | undefined;
  labels?: boolean;
  height?: number;
  sub?: (i: number) => ReactNode;
  /** When set, dragging over the bars draws new values (0..current max). */
  onSet?: (i: number, v: number) => void;
}) {
  const { L } = useLang();
  // the scale is frozen while dragging so bars don't rescale under the pointer
  const [lock, setLock] = useState<number | null>(null);
  const max = lock ?? Math.max(1, ...a);
  const edit = (e: RPointerEvent<HTMLDivElement>, m: number) => {
    const b = e.currentTarget.getBoundingClientRect();
    const i = Math.min(a.length - 1, Math.max(0, Math.floor(((e.clientX - b.left) / b.width) * a.length)));
    const v = Math.round(Math.min(1, Math.max(0, (b.bottom - (sub ? 16 : 0) - e.clientY) / height)) * m);
    if (v !== a[i]) onSet!(i, v);
  };
  const drag = onSet && {
    onPointerDown: (e: RPointerEvent<HTMLDivElement>) => {
      // shortcut: touch keeps scrolling the page (the bars are full width); touch users edit via the text input
      if (e.pointerType === "touch") return;
      e.currentTarget.setPointerCapture(e.pointerId);
      setLock(max);
      edit(e, max);
    },
    onPointerMove: (e: RPointerEvent<HTMLDivElement>) => lock !== null && edit(e, lock),
    onPointerUp: () => setLock(null),
    onPointerCancel: () => setLock(null),
  };
  return (
    <div dir="ltr" {...drag} className={cn("flex items-end gap-[3px]", onSet && "cursor-ns-resize select-none")} style={{ height: height + (labels ? 18 : 0) + (sub ? 16 : 0) }}
      title={onSet ? L("Drag over the bars to redraw the input", "برای تغییر ورودی روی ستون‌ها بکشید") : undefined}>
      {a.map((v, i) => (
        <div key={i} className="flex min-w-0 flex-1 flex-col items-center justify-end">
          {labels && a.length <= 32 && <span className="mb-0.5 font-mono text-[10px] text-mute">{v}</span>}
          <div
            className="w-full rounded-t-[3px] transition-[height,background-color] duration-150"
            style={{ height: Math.max(3, (v / max) * height), background: colorOf(i) ?? "#3a404d" }}
          />
          {sub && <span className="mt-0.5 h-4 font-mono text-[10px] text-dim">{sub(i)}</span>}
        </div>
      ))}
    </div>
  );
}

/** A row of boxed cells, e.g. an array in memory. */
export function Cells({
  a,
  colorOf,
  index = true,
  base = 0,
  w = 40,
  onHover,
}: {
  a: (number | string | null)[];
  colorOf?: (i: number) => string | undefined;
  index?: boolean;
  base?: number;
  w?: number;
  onHover?: (i: number | null) => void;
}) {
  return (
    <div dir="ltr" className="flex flex-wrap gap-1" onPointerLeave={onHover && (() => onHover(null))}>
      {a.map((v, i) => {
        const c = colorOf?.(i);
        return (
          <div key={i} className="flex flex-col items-center" onPointerEnter={onHover && (() => onHover(i))}>
            <div
              className="flex h-10 items-center justify-center rounded-md border font-mono text-sm font-semibold transition-colors duration-150"
              style={{ width: w, borderColor: c ?? C.line, background: c ? c + "26" : C.raised, color: v === null ? C.dim : C.ink }}
            >
              {v === null ? "·" : v}
            </div>
            {index && <span className="mt-0.5 font-mono text-[10px] text-dim">{i + base}</span>}
          </div>
        );
      })}
    </div>
  );
}

/* ───────────── binary tree drawing ───────────── */

/** Draws a binary tree: x = in-order rank, y = depth. Style callbacks receive the node. Nodes glide when the shape changes. */
export function TreeSvg({
  root,
  fill,
  stroke,
  note,
  maxWidth = 760,
  r = 16,
  empty,
  onNode,
  onHover,
  title,
}: {
  root: TNode | null;
  fill?: (n: TNode) => string | undefined;
  stroke?: (n: TNode) => string | undefined;
  note?: (n: TNode) => string | undefined;
  maxWidth?: number;
  r?: number;
  empty?: ReactNode;
  /** Makes nodes buttons (click, Enter, Space). */
  onNode?: (n: TNode) => void;
  onHover?: (n: TNode | null) => void;
  /** Native tooltip text per node. */
  title?: (n: TNode) => string;
}) {
  const { pts, target } = useMemo(() => {
    interface P { n: TNode; id: string; x: number; d: number; parent?: P }
    const pts: P[] = [];
    const seen = new Map<string, number>();
    let rank = 0, depth = 0;
    // keep a reference to the parent: its x (and id) is only known after its left subtree is walked
    const walk = (n: TNode | null, d: number, parent?: P) => {
      if (!n) return;
      const me: P = { n, id: "", x: 0, d, parent };
      walk(n.left, d + 1, me);
      const k = String(n.key), c = seen.get(k) ?? 0;
      seen.set(k, c + 1);
      // shortcut: equal keys may trade ids after a heap swap (cosmetic); upgrade if heaps get stable node ids
      me.id = `${k}#${c}`;
      me.x = rank++;
      depth = Math.max(depth, d);
      pts.push(me);
      walk(n.right, d + 1, me);
    };
    walk(root, 0);
    const dx = Math.max(2 * r + 6, Math.min(56, (maxWidth - 2 * r) / Math.max(1, rank)));
    const dy = 2 * r + 26;
    const target: Layout = new Map(pts.map((p) => [p.id, [r + 2 + p.x * dx, r + 4 + p.d * dy]]));
    target.set("$box", [rank * dx + r, (depth + 1) * dy + 6]); // the viewBox glides too
    return { pts, target };
  }, [root, r, maxWidth]);
  const at = useGlide(target);
  const born = useRef<Set<string> | null>(null);
  born.current ??= new Set(target.keys()); // nodes present on first paint don't pop in
  if (!root) return <div className="py-8 text-center text-sm text-dim">{empty}</div>;
  const [W, H] = at.get("$box")!;
  // edges stop at the rim so a tinted (translucent) node never shows a line through it
  const rim = (x1: number, y1: number, x2: number, y2: number) => {
    const l = Math.hypot(x2 - x1, y2 - y1) || 1, ux = ((x2 - x1) / l) * r, uy = ((y2 - y1) / l) * r;
    return { x1: x1 + ux, y1: y1 + uy, x2: x2 - ux, y2: y2 - uy };
  };
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto block w-full" style={{ maxWidth: W }} role={onNode ? undefined : "img"}>
      {pts.map((p) => {
        if (!p.parent) return null;
        const [x1, y1] = at.get(p.parent.id)!, [x2, y2] = at.get(p.id)!;
        return <line key={"e" + p.id} {...rim(x1, y1, x2, y2)} stroke="#3a404d" strokeWidth={1.5} strokeLinecap="round" />;
      })}
      {pts.map((p) => {
        const f = fill?.(p.n);
        const s = stroke?.(p.n);
        const red = p.n.red;
        const [x, y] = at.get(p.id)!;
        const button = onNode && {
          role: "button",
          tabIndex: 0,
          "aria-label": title?.(p.n) ?? String(p.n.key),
          onClick: () => onNode(p.n),
          onKeyDown: (e: KeyboardEvent) => {
            if (e.key !== "Enter" && e.key !== " ") return;
            e.preventDefault();
            onNode(p.n);
          },
        };
        return (
          <g key={p.id} {...button} className={onNode ? "cursor-pointer" : undefined}
            onPointerEnter={onHover && (() => onHover(p.n))} onPointerLeave={onHover && (() => onHover(null))}>
            {title && <title>{title(p.n)}</title>}
            <g className={born.current!.has(p.id) ? undefined : "pop-svg"}>
              <circle
                cx={x} cy={y} r={r - 0.75}
                fill={f ? f + "2e" : red === undefined ? C.raised : red ? "#5c1a26" : C.bg}
                stroke={s ?? f ?? (red ? "#fb7185" : "#4a505e")}
                strokeWidth={s || f ? 2 : 1.25}
                className="transition-[fill,stroke] duration-150"
              />
              <text x={x} y={y} dy="0.35em" textAnchor="middle" fontSize={r > 14 ? 12 : 10} fontWeight={600} fill={C.ink}>
                {p.n.key}
              </text>
              {note?.(p.n) && (
                <text x={x} y={y + r + 12} textAnchor="middle" fontSize={9.5} fill={C.mute}>
                  {note(p.n)}
                </text>
              )}
            </g>
          </g>
        );
      })}
    </svg>
  );
}

/* ───────────── inputs ───────────── */

/** Comma/space separated integers. Shows the parse error inline instead of throwing. */
export function NumList({
  value,
  onChange,
  max = 40,
  label,
  className,
}: {
  value: number[];
  onChange: (a: number[]) => void;
  max?: number;
  label?: ReactNode;
  className?: string;
}) {
  const { L } = useLang();
  const [text, setText] = useState(value.join(", "));
  const [err, setErr] = useState("");
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    setText(value.join(", "));
    setErr("");
  }
  const commit = () => {
    const parts = text.split(/[\s,،]+/).filter(Boolean);
    const nums = parts.map(Number);
    if (nums.some((x) => !Number.isInteger(x) || x < 0 || x > 999)) return setErr(L("Whole numbers 0–999 only.", "فقط اعداد صحیح ۰ تا ۹۹۹."));
    if (nums.length > max) return setErr(L(`At most ${max} numbers.`, `حداکثر ${max} عدد.`));
    setErr("");
    onChange(nums);
  };
  return (
    <label className={cn("block min-w-56 flex-1", className)}>
      {label && <span className="mb-1 block text-xs font-medium text-mute">{label}</span>}
      <input
        dir="ltr"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && commit()}
        className="w-full rounded-lg border border-line bg-bg/60 px-3 py-1.5 text-sm text-ink outline-none focus:border-dim"
      />
      {err && <span className="mt-1 block text-xs text-bad">{err}</span>}
    </label>
  );
}

/** Small key input + action buttons row used by the tree/heap editors. */
export function KeyInput({ onSubmit, placeholder, children }: { onSubmit: (k: number) => void; placeholder?: string; children?: (k: number | null) => ReactNode }) {
  const [v, setV] = useState("");
  const k = /^\d{1,3}$/.test(v.trim()) ? Number(v) : null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        dir="ltr"
        value={v}
        placeholder={placeholder}
        onChange={(e) => setV(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && k !== null) {
            onSubmit(k);
            setV("");
          }
        }}
        className="w-24 rounded-lg border border-line bg-bg/60 px-3 py-1.5 text-sm text-ink outline-none focus:border-dim"
      />
      {children?.(k)}
    </div>
  );
}

export function Legend({ items }: { items: [string, ReactNode][] }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-mute">
      {items.map(([c, label], i) => (
        <span key={i} className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: c }} />
          {label}
        </span>
      ))}
    </div>
  );
}

/** A code block with optional highlighted line (1-based). Always LTR. */
export function CodeBlock({ code, hl }: { code: string; hl?: number }) {
  return (
    <pre dir="ltr" className="overflow-x-auto rounded-xl border border-line bg-bg/70 p-3 text-[12.5px] leading-relaxed">
      {code.split("\n").map((ln, i) => (
        <div key={i} className={cn("rounded px-1", hl === i + 1 && "bg-c1/15 text-ink")} style={{ color: hl === i + 1 ? undefined : C.mute }}>
          {ln || " "}
        </div>
      ))}
    </pre>
  );
}
