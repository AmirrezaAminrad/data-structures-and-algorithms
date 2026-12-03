import { useMemo, useRef, useState } from "react";
import { Button, Panel, Segmented, Stat } from "../../components/ui";
import { Legend, PlayerBar, usePlayer } from "../../components/viz";
import { FREE, MUD, WALL, pathCost, pathTrace, type Grid, type PathAlgo } from "../../lib/graph";
import { useLang, type Txt } from "../../lib/i18n";
import { C } from "../../lib/theme";

const COLS = 26, ROWS = 14;
type Tool = "wall" | "mud" | "erase" | "start" | "target";
export const PATH_NAMES: Record<PathAlgo, Txt> = { bfs: ["BFS", "BFS"], dfs: ["DFS", "DFS"], dijkstra: ["Dijkstra", "دایکسترا"], astar: ["A*", "A*"] };

function demoGrid(): Grid {
  const cells = new Array(COLS * ROWS).fill(FREE);
  for (let r = 1; r < ROWS - 3; r++) cells[r * COLS + 9] = WALL;
  for (let r = 3; r < ROWS; r++) cells[r * COLS + 17] = WALL;
  for (let r = 4; r < 10; r++) for (let c = 11; c < 15; c++) cells[r * COLS + c] = MUD;
  return { cells, cols: COLS, rows: ROWS, start: 6 * COLS + 3, target: 7 * COLS + 22 };
}

/** ~28% walls and ~10% mud scattered at random; start and target stay free. */
function randomMaze(g: Grid): Grid {
  const cells = g.cells.map((_, i) => {
    if (i === g.start || i === g.target) return FREE;
    const r = Math.random();
    return r < 0.28 ? WALL : r < 0.38 ? MUD : FREE;
  });
  return { ...g, cells };
}

/** Port of project 03's grid page: paint walls (impassable) and mud (cost 5), then watch a search expand. */
export function GridLab({ algos = ["bfs", "dfs", "dijkstra", "astar"] as PathAlgo[], initial = "dijkstra" as PathAlgo, color = C.cur }) {
  const { L, tx } = useLang();
  const [grid, setGrid] = useState(demoGrid);
  const [algo, setAlgo] = useState<PathAlgo>(initial);
  const [tool, setTool] = useState<Tool>("wall");
  const painting = useRef(false);
  const events = useMemo(() => pathTrace(algo, grid), [algo, grid]);
  const p = usePlayer(events, 40);
  const state = useMemo(() => {
    const visited = new Set<number>(), frontier = new Set<number>();
    let path: number[] | null | undefined;
    for (let i = 0; i <= p.i; i++) {
      const e = events[i];
      if (e.t === "visit") (visited.add(e.v), frontier.delete(e.v));
      else if (e.t === "frontier") frontier.add(e.v);
      else path = e.path;
    }
    return { visited, frontier, path };
  }, [events, p.i]);
  const all = useMemo(() => algos.map((a) => {
    const ev = pathTrace(a, grid), done = ev.at(-1)!;
    return { a, visits: ev.filter((e) => e.t === "visit").length, path: done.t === "done" ? done.path : null };
  }), [algos, grid]);

  // functional updates: a fast drag fires several events before React re-renders
  const paint = (i: number) =>
    setGrid((g) => {
      if (tool === "start" || tool === "target") return i === g.start || i === g.target || g.cells[i] === WALL ? g : { ...g, [tool]: i };
      if (i === g.start || i === g.target) return g;
      const v = tool === "wall" ? WALL : tool === "mud" ? MUD : FREE;
      if (g.cells[i] === v) return g;
      const cells = [...g.cells];
      cells[i] = v;
      return { ...g, cells };
    });
  const svgRef = useRef<SVGSVGElement>(null);
  const last = useRef<[number, number] | null>(null);
  const cellAt = (e: React.PointerEvent): [number, number] => {
    const b = svgRef.current!.getBoundingClientRect();
    const c = Math.min(COLS - 1, Math.max(0, Math.floor(((e.clientX - b.left) / b.width) * COLS)));
    const r = Math.min(ROWS - 1, Math.max(0, Math.floor(((e.clientY - b.top) / b.height) * ROWS)));
    return [r, c];
  };
  const onDown = (e: React.PointerEvent) => {
    painting.current = true;
    const [r, c] = cellAt(e);
    last.current = [r, c];
    paint(r * COLS + c);
  };
  const onMove = (e: React.PointerEvent) => {
    if (!painting.current || tool === "start" || tool === "target") return;
    const [r, c] = cellAt(e), [r0, c0] = last.current ?? [r, c];
    const steps = Math.max(Math.abs(r - r0), Math.abs(c - c0));
    for (let k = 1; k <= steps; k++) paint(Math.round(r0 + ((r - r0) * k) / steps) * COLS + Math.round(c0 + ((c - c0) * k) / steps)); // every cell between samples
    last.current = [r, c];
  };
  const onPath = new Set(state.path ?? []);
  const size = 22;
  return (
    <Panel title={L("Grid pathfinding", "مسیریابی روی شبکه")}
      right={<Segmented value={algo} onChange={setAlgo} color={color} options={algos.map((a) => ({ value: a, label: tx(PATH_NAMES[a]) }))} />}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="text-xs text-dim">{L("Brush:", "قلم:")}</span>
        <Segmented value={tool} onChange={setTool}
          options={[
            { value: "wall", label: L("Wall", "دیوار") }, { value: "mud", label: L("Mud ×5", "گل ×۵") }, { value: "erase", label: L("Erase", "پاک‌کن") },
            { value: "start", label: L("Start", "مبدأ") }, { value: "target", label: L("Target", "مقصد") },
          ]} />
        <Button onClick={() => setGrid({ ...grid, cells: new Array(COLS * ROWS).fill(FREE) })}>{L("Clear", "پاک کردن")}</Button>
        <Button onClick={() => setGrid(demoGrid())}>{L("Demo", "نمونه")}</Button>
        <Button onClick={() => setGrid(randomMaze(grid))}>{L("Random maze", "هزارتوی تصادفی")}</Button>
      </div>
      <div dir="ltr" className="overflow-x-auto">
        <svg ref={svgRef} viewBox={`0 0 ${COLS * size} ${ROWS * size}`} className="block w-full min-w-[520px] touch-none select-none"
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={() => (painting.current = false)} onPointerLeave={() => (painting.current = false)}>
          {grid.cells.map((c, i) => {
            const x = (i % COLS) * size, y = Math.floor(i / COLS) * size;
            const fill = i === grid.start ? C.done : i === grid.target ? C.swap : c === WALL ? "#454b59" : onPath.has(i) ? C.path
              : state.visited.has(i) ? (c === MUD ? "#6b4f2a" : color + "55") : state.frontier.has(i) ? C.compare + "66" : c === MUD ? "#4a3a22" : C.raised;
            return (
              <rect key={i} x={x + 1} y={y + 1} width={size - 2} height={size - 2} rx={3} fill={fill} />
            );
          })}
        </svg>
      </div>
      <div className="mt-2">
        <Legend items={[[C.done, L("start", "مبدأ")], [C.swap, L("target", "مقصد")], ["#454b59", L("wall", "دیوار")], ["#4a3a22", L("mud (cost 5)", "گل (هزینهٔ ۵)")], [C.compare, L("frontier", "مرز")], [color, L("settled", "قطعی‌شده")], [C.path, L("path", "مسیر")]]} />
      </div>
      <div className="mt-3"><PlayerBar p={p} color={color} maxSpeed={200} /></div>
      <div className="mt-4 grid gap-3 sm:grid-cols-4">
        {all.map(({ a, visits, path }) => (
          <Stat key={a} label={tx(PATH_NAMES[a])} value={path ? pathCost(grid, path) : "∞"} color={a === algo ? color : undefined}
            sub={L(`cost · ${visits} cells settled`, `هزینه · ${visits} خانهٔ بررسی‌شده`)} />
        ))}
      </div>
      <p className="mt-2 text-xs text-dim">
        {L("BFS finds the fewest steps but ignores mud; DFS finds some path; Dijkstra finds the cheapest; A* finds the same cheapest path while settling fewer cells, steered by the Manhattan distance to the target.",
          "BFS کمترین تعداد گام را پیدا می‌کند ولی گل را نادیده می‌گیرد؛ DFS فقط یک مسیر پیدا می‌کند؛ دایکسترا ارزان‌ترین مسیر را می‌یابد؛ A* همان ارزان‌ترین مسیر را با بررسی خانه‌های کمتر پیدا می‌کند، چون فاصلهٔ منهتنی تا مقصد هدایتش می‌کند.")}
      </p>
    </Panel>
  );
}
