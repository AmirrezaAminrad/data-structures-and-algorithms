import { useMemo } from "react";
import { Panel, Stat } from "../../components/ui";
import { Cells, PlayerBar, usePlayer } from "../../components/viz";
import { kruskal, primWeight, type Graph } from "../../lib/graph";
import { useLang } from "../../lib/i18n";
import { C } from "../../lib/theme";
import { GraphView } from "./GraphView";

export const WEIGHTED: Graph = {
  n: 7,
  pos: [[40, 120], [150, 30], [150, 210], [280, 30], [280, 210], [400, 120], [520, 120]],
  edges: [[0, 1, 7], [0, 2, 5], [1, 2, 8], [1, 3, 9], [2, 3, 7], [2, 4, 5], [3, 4, 15], [3, 5, 6], [4, 5, 8], [4, 6, 9], [5, 6, 11]],
};

/** Kruskal's MST with union-find (project 06): edges by weight, skip any that would close a cycle. */
export function KruskalLab({ color = C.cur }: { color?: string }) {
  const { L } = useLang();
  const { sorted, frames, weight } = useMemo(() => kruskal(WEIGHTED), []);
  const p = usePlayer(frames, 1);
  const f = p.f;
  const idxOf = (k: number) => WEIGHTED.edges.findIndex(([u, v, w]) => u === sorted[k][0] && v === sorted[k][1] && w === sorted[k][2]);
  const taken = new Set(f.taken.map(idxOf)), rejected = new Set(f.rejected.map(idxOf)), cur = f.edge >= 0 ? idxOf(f.edge) : -1;
  const sum = f.taken.reduce((s, k) => s + sorted[k][2], 0);
  return (
    <Panel title={L("Kruskal's minimum spanning tree", "درخت پوشای کمینه با الگوریتم کراسکال")}>
      <GraphView g={WEIGHTED} eStroke={(i) => (i === cur && !taken.has(i) ? C.swap : taken.has(i) ? C.done : rejected.has(i) ? "#3a2a30" : undefined)} />
      <div dir="ltr" className="mt-3 flex flex-wrap gap-1.5">
        {sorted.map(([u, v, w], k) => (
          <span key={k} className="rounded-md border px-2 py-1 font-mono text-xs"
            style={{ borderColor: k === f.edge ? color : C.line, color: f.taken.includes(k) ? C.done : f.rejected.includes(k) ? C.dim : C.ink, textDecoration: f.rejected.includes(k) ? "line-through" : undefined }}>
            {u}–{v}:{w}
          </span>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <span className="text-xs text-dim">{L("union-find parent[]:", "آرایهٔ parent در union-find:")}</span>
        <Cells a={f.parent} w={30} colorOf={(i) => (f.parent[i] === i ? color : undefined)} />
      </div>
      <div className="mt-3"><PlayerBar p={p} color={color} maxSpeed={6} /></div>
      <div className="mt-4 grid grid-cols-3 gap-3">
        <Stat label={L("Tree weight", "وزن درخت")} value={sum} color={C.done} />
        <Stat label={L("Edges taken", "یال‌های انتخاب‌شده")} value={`${f.taken.length} / ${WEIGHTED.n - 1}`} />
        <Stat label={L("Prim's answer", "پاسخ پریم")} value={primWeight(WEIGHTED)} sub={weight === primWeight(WEIGHTED) ? L("matches Kruskal", "با کراسکال یکسان است") : "≠"} />
      </div>
      <p className="mt-2 text-xs text-dim">
        {L("find() answers 'are u and v already connected?' by comparing roots; union() hangs the smaller tree under the larger and path compression flattens it, so each operation is almost O(1) (inverse Ackermann).",
          "find() با مقایسهٔ ریشه‌ها پاسخ می‌دهد «آیا u و v از قبل به هم وصل‌اند؟»؛ union() درخت کوچک‌تر را زیر بزرگ‌تر می‌گذارد و فشرده‌سازی مسیر آن را تخت می‌کند، پس هر عمل تقریباً O(1) است (معکوس تابع آکرمن).")}
      </p>
    </Panel>
  );
}
