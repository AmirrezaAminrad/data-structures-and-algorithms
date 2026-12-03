import { useId, useLayoutEffect, useRef, useState } from "react";
import { useLang } from "../lib/i18n";
import { C, MODULES, mapEdges, type ModuleId } from "../lib/theme";
import { cn } from "../utils/cn";

// Hand-placed layers (longest prerequisite chain) and lanes (-1 / 0 / +1). Eleven nodes need no layout engine.
const PLACE: Record<ModuleId, [layer: number, lane: number]> = {
  overview: [0, 0], basics: [1, 0], sorting: [2, -1], linear: [2, 1], dc: [3, -1],
  trees: [3, 1], bst: [4, -1], heaps: [4, 1], graphs: [5, 1], projects: [6, 0], exams: [5, -1],
};
const EDGES = mapEdges();
const LAYERS = 6;

/** The course as a dependency graph: left to right on wide screens, top to bottom on narrow ones. */
export function CourseMap({ go }: { go: (id: ModuleId) => void }) {
  const { L, tx, lang } = useLang();
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  const [hot, setHot] = useState<ModuleId | null>(null);
  const arrow = useId().replace(/:/g, "") + "arrow";

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  const wide = w >= 960; // below this the layer gaps get too narrow for readable crossings
  const nw = wide ? 112 : Math.min(150, w * 0.38), nh = 58;
  const H = wide ? 236 : LAYERS * 92 + nh + 8;
  // flow coordinates: u runs along the layers, v across the lanes; screen() maps them per orientation
  const span = wide ? nw : nh;
  const uOf = (layer: number) => (wide ? span / 2 + 2 + (layer * (w - span - 4)) / LAYERS : span / 2 + 4 + layer * 92);
  const vOf = (lane: number) => (wide ? H / 2 + lane * 70 : w / 2 + lane * w * 0.27);
  const screen = (u: number, v: number) => (wide ? { x: lang === "fa" ? w - u : u, y: v } : { x: v, y: u });
  const pos = (id: ModuleId) => screen(uOf(PLACE[id][0]), vOf(PLACE[id][1]));
  /** An edge that skips layers passes through the empty centre lane of each layer it crosses. */
  const route = (a: ModuleId, b: ModuleId) => {
    const [la, va] = PLACE[a], [lb, vb] = PLACE[b];
    const pts: [number, number][] = [[uOf(la) + span / 2, vOf(va)]];
    for (let l = la + 1; l < lb; l++) pts.push([uOf(l), vOf(0)]);
    pts.push([uOf(lb) - span / 2 - 2, vOf(vb)]);
    const P = (u: number, v: number) => { const o = screen(u, v); return `${o.x} ${o.y}`; };
    return pts.reduce((d, [u, v], i) => {
      if (i === 0) return `M${P(u, v)}`;
      const [u0, v0] = pts[i - 1], m = (u0 + u) / 2;
      return `${d}C${P(m, v0)} ${P(m, v)} ${P(u, v)}`;
    }, "");
  };
  const touches = (a: ModuleId, b: ModuleId) => hot !== null && (a === hot || b === hot);

  return (
    <nav aria-label={L("Course map", "نقشهٔ درس")}>
      <div ref={box} className="relative" style={{ height: w ? H : 236 }}>
        {w > 0 && (
          <svg className="pointer-events-none absolute inset-0" width={w} height={H} aria-hidden>
            <defs>
              {[["", "#3a404d"], ["hot", C.ink], ["off", "#20242c"]].map(([k, c]) => (
                <marker key={k} id={arrow + k} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto" markerUnits="userSpaceOnUse">
                  <path d="M1 1.2 6.8 4 1 6.8" fill="none" stroke={c} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                </marker>
              ))}
            </defs>
            {EDGES.map(([a, b]) => {
              const d = route(a, b);
              const on = touches(a, b), k = on ? "hot" : hot ? "off" : "";
              return (
                <path
                  key={a + b}
                  d={d}
                  fill="none"
                  stroke={on ? C.ink : hot ? "#20242c" : "#3a404d"}
                  strokeWidth={on ? 1.75 : 1.25}
                  markerEnd={`url(#${arrow + k})`}
                  className="transition-[stroke] duration-200"
                />
              );
            })}
          </svg>
        )}
        {w > 0 &&
          MODULES.map((m) => {
            const { x, y } = pos(m.id);
            const near = hot === m.id || EDGES.some(([a, b]) => touches(a, b) && (a === m.id || b === m.id));
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => go(m.id)}
                onPointerEnter={() => setHot(m.id)}
                onPointerLeave={() => setHot(null)}
                onFocus={() => setHot(m.id)}
                onBlur={() => setHot(null)}
                title={tx(m.question)}
                className={cn(
                  "absolute flex flex-col justify-center rounded-lg border bg-surface px-3 text-start transition-[border-color,background-color,opacity] duration-200",
                  "border-line hover:border-dim hover:bg-raised",
                  hot && !near && "opacity-45",
                )}
                style={{ left: x - nw / 2, top: y - nh / 2, width: nw, height: nh }}
              >
                <span className="font-mono text-[11px] leading-none" style={{ color: m.hex }}>{m.num}</span>
                <span className={cn("mt-1 text-[13px] font-medium leading-tight text-ink", "line-clamp-2")}>{tx(m.short)}</span>
              </button>
            );
          })}
      </div>
    </nav>
  );
}
