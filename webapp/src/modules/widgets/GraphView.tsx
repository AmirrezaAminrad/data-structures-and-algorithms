import { useId, useRef, useState, type PointerEvent } from "react";
import { adjacency, type Graph } from "../../lib/graph";
import { useLang } from "../../lib/i18n";
import { C } from "../../lib/theme";

const R = 16;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Draws a small graph; callbacks colour vertices and edges (edge index into g.edges).
 * Vertices can be dragged; a press without movement counts as a click (onVertex).
 */
export function GraphView({
  g, vFill, eStroke, eLabel = true, onVertex, onHover,
}: {
  g: Graph;
  vFill?: (v: number) => string | undefined;
  eStroke?: (i: number) => string | undefined;
  eLabel?: boolean;
  onVertex?: (v: number) => void;
  onHover?: (v: number | null) => void;
}) {
  const { L } = useLang();
  // the viewBox stays put while vertices are dragged around inside it
  const W = Math.max(...g.pos.map((p) => p[0])) + 40, H = Math.max(...g.pos.map((p) => p[1])) + 40;
  const id = useId().replace(/:/g, "");
  const svg = useRef<SVGSVGElement>(null);
  const [pos, setPos] = useState(g.pos);
  // compared by content, so a caller may rebuild `pos` every render without looping
  const sig = JSON.stringify(g.pos);
  const [seen, setSeen] = useState(sig);
  const [hot, setHot] = useState<number | null>(null);
  const drag = useRef<{ v: number; ox: number; oy: number; x0: number; y0: number; moved: boolean } | null>(null);
  if (seen !== sig) {
    setSeen(sig);
    setPos(g.pos);
    return null; // React re-renders at once; the stale positions may not even match the new vertex count
  }
  const adj = adjacency(g);
  const name = (v: number) => g.names?.[v] ?? String(v);
  const hover = (v: number | null) => {
    setHot(v);
    onHover?.(v);
  };
  const toSvg = (e: PointerEvent) => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current!.getScreenCTM()!.inverse());
    return [p.x, p.y];
  };
  const vertexHandlers = (v: number) => ({
    onPointerDown: (e: PointerEvent<SVGGElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      const [x, y] = toSvg(e);
      drag.current = { v, ox: pos[v][0] - x, oy: pos[v][1] - y, x0: x, y0: y, moved: false };
    },
    onPointerMove: (e: PointerEvent<SVGGElement>) => {
      const d = drag.current;
      if (d?.v !== v) return;
      const [x, y] = toSvg(e);
      d.moved ||= Math.hypot(x - d.x0, y - d.y0) > 4;
      if (d.moved) setPos(pos.map((p, k) => (k === v ? [clamp(x + d.ox, R, W - R), clamp(y + d.oy, R, H - R)] : p)));
    },
    onPointerUp: () => {
      const d = drag.current;
      drag.current = null;
      if (d && !d.moved) onVertex?.(v);
    },
    onPointerCancel: () => (drag.current = null),
    onPointerEnter: () => hover(v),
    onPointerLeave: () => hover(null),
  });
  return (
    <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="mx-auto block w-full select-none" style={{ maxWidth: W * 1.2 }}>
      <defs>
        <marker id={id + "a"} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse" markerUnits="userSpaceOnUse">
          <path d="M1 1.5 9 5 1 8.5" fill="none" stroke={C.mute} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
        </marker>
      </defs>
      {g.edges.map(([u, v, w], i) => {
        const [x1, y1] = pos[u], [x2, y2] = pos[v];
        // hovering a vertex lifts its edges, unless the caller is already colouring them
        const s = eStroke?.(i) ?? (hot !== null && (u === hot || v === hot) ? C.mute : undefined);
        if (u === v) // self-loop: a small arc on the vertex's right
          return <path key={i} d={`M${x1 + R * 0.7} ${y1 - R * 0.7} a12 12 0 1 1 0 ${R * 1.4}`} fill="none" stroke={s ?? "#3a404d"} strokeWidth={1.5} markerEnd={g.directed ? `url(#${id}a)` : undefined} />;
        // stop at the rim (plus a hair for the arrowhead) instead of hiding the end under the vertex
        const l = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / l, uy = (y2 - y1) / l, e = R + (g.directed ? 2.5 : 0);
        return (
          <g key={i}>
            <line
              x1={x1 + ux * R} y1={y1 + uy * R} x2={x2 - ux * e} y2={y2 - uy * e}
              stroke={s ?? "#3a404d"} strokeWidth={s ? (s === C.mute ? 2 : 3) : 1.5} strokeLinecap="round"
              markerEnd={g.directed ? `url(#${id}a)` : undefined}
              className="transition-[stroke,stroke-width] duration-150"
            />
            {eLabel && w !== undefined && (
              <text
                x={(x1 + x2) / 2} y={(y1 + y2) / 2} dy="0.35em" textAnchor="middle" fontSize={11} fontWeight={600}
                fill={s ?? C.mute} stroke={C.body} strokeWidth={4} strokeLinejoin="round" paintOrder="stroke"
              >
                {w}
              </text>
            )}
          </g>
        );
      })}
      {pos.map(([x, y], v) => {
        const f = vFill?.(v);
        const tip = L(`vertex ${name(v)} · neighbours: ${adj[v].map(name).join(", ") || "none"}`, `رأس ${name(v)} · همسایه‌ها: ${adj[v].map(name).join("، ") || "ندارد"}`);
        return (
          <g
            key={v}
            {...vertexHandlers(v)}
            role={onVertex ? "button" : undefined}
            tabIndex={onVertex ? 0 : undefined}
            aria-label={onVertex ? tip : undefined}
            onKeyDown={onVertex && ((e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onVertex(v)))}
            className={onVertex ? "cursor-pointer touch-none" : "cursor-grab touch-none"}
          >
            <title>{tip}</title>
            <circle cx={x} cy={y} r={R - 0.75} fill={f ? f + "2e" : C.raised} stroke={f ?? (v === hot ? C.ink : "#4a505e")} strokeWidth={f || v === hot ? 2 : 1.25} className="transition-[fill,stroke] duration-150" />
            <text x={x} y={y} dy="0.35em" textAnchor="middle" fontSize={12} fontWeight={600} fill={C.ink}>{name(v)}</text>
          </g>
        );
      })}
    </svg>
  );
}
