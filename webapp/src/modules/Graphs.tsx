import { useMemo, useState } from "react";
import { Callout, ModuleHeader, Panel, Section, Segmented, Slider, Stat, Switch } from "../components/ui";
import { Cells, PlayerBar, usePlayer } from "../components/viz";
import { adjacency, bfs, dfs, type Graph } from "../lib/graph";
import { useLang } from "../lib/i18n";
import { C, getModule } from "../lib/theme";
import { GraphView } from "./widgets/GraphView";
import { GridLab } from "./widgets/GridLab";
import { KruskalLab } from "./widgets/KruskalLab";

// The two graphs on slides 230-233: undirected for BFS (source s), directed for DFS (z has a self-loop).
const BFS_G: Graph = {
  n: 9, names: [..."rstuvwxyz"],
  pos: [[112, 174], [208, 214], [76, 278], [208, 302], [304, 174], [184, 54], [364, 54], [340, 278], [436, 198]],
  edges: [[0, 1], [0, 2], [0, 5], [1, 3], [1, 4], [2, 3], [3, 7], [4, 5], [4, 7], [5, 6], [5, 8], [6, 7], [6, 8]],
};
const DFS_G: Graph = {
  n: 6, names: [..."uvwxyz"], directed: true,
  pos: [[60, 50], [200, 50], [340, 50], [60, 190], [200, 190], [340, 190]],
  edges: [[0, 1], [0, 3], [1, 4], [2, 4], [2, 5], [3, 1], [4, 3], [5, 5]],
};
const SMALL: Graph = { n: 4, pos: [[40, 40], [200, 40], [40, 180], [200, 180]], edges: [[0, 1], [0, 2], [0, 3], [1, 2], [2, 3]] };

/** Kₙ on a circle: every pair of vertices joined. */
function CompleteGraph() {
  const { L } = useLang();
  const mod = getModule("graphs");
  const [n, setN] = useState(5);
  const g: Graph = useMemo(() => ({
    n,
    pos: Array.from({ length: n }, (_, i) => [130 + 100 * Math.sin((2 * Math.PI * i) / n), 120 - 100 * Math.cos((2 * Math.PI * i) / n)] as [number, number]),
    edges: Array.from({ length: n }, (_, u) => Array.from({ length: n - u - 1 }, (_, k) => [u, u + k + 1] as [number, number])).flat(),
  }), [n]);
  const e = (n * (n - 1)) / 2;
  return (
    <Panel title={L("The complete graph Kₙ", "گراف کامل Kₙ")}>
      <div className="grid items-center gap-6 md:grid-cols-[1fr_1.2fr]">
        <GraphView key={n} g={g} eLabel={false} />
        <div className="space-y-4">
          <Slider label="n" value={n} min={1} max={9} onChange={setN} color={mod.hex} />
          <div className="grid grid-cols-3 gap-3">
            <Stat label={L("Degree of each vertex", "درجهٔ هر رأس")} value={n - 1} sub="n − 1" color={mod.hex} />
            <Stat label={L("Edges", "یال‌ها")} value={e} sub="n(n − 1)/2" />
            <Stat label={L("Sum of degrees", "مجموع درجه‌ها")} value={n * (n - 1)} sub="= 2|E|" />
          </div>
          <p className="text-xs text-dim">{L("Every edge has two ends, so in any undirected graph the degrees add up to twice the number of edges. With no self-loops and no repeated edges, n(n − 1)/2 is the most edges n vertices can have, and Kₙ is the graph that reaches it.", "هر یال دو سر دارد، پس در هر گراف بدون جهت مجموع درجه‌ها دو برابر تعداد یال‌هاست. بدون طوقه و یال تکراری، n(n − 1)/2 بیشترین تعداد یال ممکن برای n رأس است و Kₙ گرافی است که به آن می‌رسد.")}</p>
        </div>
      </div>
    </Panel>
  );
}

function Vocabulary() {
  const { L } = useLang();
  const terms: [string, string][] = [
    [L("Adjacent", "همجوار"), L("x and y are adjacent if an edge joins them.", "x و y همجوارند اگر یالی آن‌ها را به هم وصل کند.")],
    [L("Path", "مسیر"), L("a sequence v₀, v₁, …, vₙ where each vᵢ is adjacent to vᵢ₋₁; its length is n edges.", "دنباله‌ای v₀, v₁, …, vₙ که هر vᵢ با vᵢ₋₁ همجوار است؛ طول آن n یال است.")],
    [L("Simple path, cycle", "مسیر ساده، دور"), L("simple: all vertices distinct. A cycle is a closed simple path (v₀ = vₙ) of length 3 or more.", "ساده: همهٔ رئوس متمایز. دور یک مسیر سادهٔ بسته (v₀ = vₙ) با طول ۳ یا بیشتر است.")],
    [L("Connected", "همبند"), L("some path joins every pair of vertices.", "بین هر دو رأس مسیری وجود دارد.")],
    [L("Weighted, labelled", "وزن‌دار، برچسب‌دار"), L("each edge carries a number w(e) or other data.", "هر یال یک عدد w(e) یا داده‌ای دیگر دارد.")],
    [L("Subgraph", "زیرگراف"), L("H = (W, F) with W ⊆ V and F ⊆ E.", "H = (W, F) با W ⊆ V و F ⊆ E.")],
    [L("Bipartite", "دوبخشی"), L("V splits into two sets U, W and every edge runs between them.", "V به دو مجموعهٔ U و W تقسیم می‌شود و هر یال بین آن دو است.")],
    [L("In- and out-degree", "درجهٔ ورودی و خروجی"), L("directed: edges ending at u, edges leaving u. Out-degree > 0 and in-degree 0 makes u a source; the reverse makes it a sink.", "جهت‌دار: یال‌هایی که به u می‌رسند و یال‌هایی که از u خارج می‌شوند. اگر درجهٔ خروجی مثبت و ورودی صفر باشد u منبع است و برعکس آن چاه.")],
    [L("Strongly / unilaterally connected", "همبند قوی / یک‌طرفه"), L("strongly: paths u → v and v → u for every pair. Unilaterally: at least one of the two for every pair.", "قوی: برای هر زوج، مسیر u → v و v → u هر دو وجود دارند. یک‌طرفه: برای هر زوج دست‌کم یکی از آن دو.")],
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {terms.map(([t, d]) => (
        <div key={t} className="rounded-xl border border-line bg-surface/60 p-3">
          <div className="font-semibold text-ink">{t}</div>
          <div className="mt-1 text-xs leading-relaxed text-dim">{d}</div>
        </div>
      ))}
    </div>
  );
}

function Representations() {
  const { L } = useLang();
  const mod = getModule("graphs");
  const [directed, setDirected] = useState(false);
  const g = { ...SMALL, directed, edges: directed ? ([[0, 1], [1, 2], [2, 0], [0, 3], [3, 2]] as [number, number][]) : SMALL.edges };
  const adj = adjacency(g);
  const has = (u: number, v: number) => adj[u].includes(v);
  // one hover state shared by the three views: a vertex {u}, or an edge {u, v}
  const [hot, setHot] = useState<{ u: number; v?: number } | null>(null);
  const isEdge = (a: number, b: number) =>
    !!hot && (hot.v === undefined ? a === hot.u || b === hot.u : (a === hot.u && b === hot.v) || (!directed && a === hot.v && b === hot.u));
  const tint = (on: boolean) => (on ? { background: mod.hex + "22", borderColor: mod.hex } : undefined);
  return (
    <Panel title={L("Adjacency matrix and adjacency lists", "ماتریس مجاورت و لیست‌های مجاورت")}
      right={<Switch on={directed} onChange={setDirected} label={L("Directed", "جهت‌دار")} color={mod.hex} />}>
      <div className="grid items-center gap-6 md:grid-cols-3">
        <GraphView g={g} onHover={(v) => setHot(v === null ? null : { u: v })}
          vFill={(v) => (hot && (v === hot.u || v === hot.v) ? mod.hex : undefined)}
          eStroke={(i) => (isEdge(g.edges[i][0], g.edges[i][1]) ? mod.hex : undefined)} />
        <table dir="ltr" className="mx-auto font-mono text-sm" onPointerLeave={() => setHot(null)}>
          <tbody>
            <tr><td />{adj.map((_, v) => <td key={v} className="px-2 text-center text-dim">{v}</td>)}</tr>
            {adj.map((_, u) => (
              <tr key={u}>
                <td className="pe-2 text-dim" style={{ color: hot?.u === u ? mod.hex : undefined }}>{u}</td>
                {adj.map((_, v) => (
                  <td key={v} onPointerEnter={() => setHot(has(u, v) ? { u, v } : null)}
                    className="h-8 w-8 border border-line text-center transition-colors duration-150"
                    style={{ color: has(u, v) ? mod.hex : C.dim, ...tint(hot?.v === undefined ? hot?.u === u || hot?.u === v : isEdge(u, v)) }}>
                    {has(u, v) ? 1 : 0}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <div dir="ltr" className="space-y-1.5 font-mono text-sm" onPointerLeave={() => setHot(null)}>
          {adj.map((l, u) => (
            <div key={u} className="flex items-center gap-1.5">
              <span className="w-5 text-dim" style={{ color: hot?.u === u ? mod.hex : undefined }}>{u}</span>
              {l.map((v) => (
                <span key={v} onPointerEnter={() => setHot({ u, v })} className="rounded border border-line px-2 py-0.5 text-ink transition-colors duration-150"
                  style={tint(hot?.v === undefined ? hot?.u === u : isEdge(u, v))}>{v}</span>
              ))}
              <span className="text-dim">/</span>
            </div>
          ))}
        </div>
      </div>
      <p className="mt-2 text-xs text-dim">{L("Hover a vertex, a 1 in the matrix or a list entry: the same edge lights up in all three views. Vertices can be dragged.", "نشانگر را روی یک رأس، یک ۱ در ماتریس یا یک خانهٔ لیست ببرید: همان یال در هر سه نما روشن می‌شود. رئوس را می‌توان جابه‌جا کرد.")}</p>
      <p className="mt-3 text-xs text-dim">
        {directed
          ? L("Directed: each edge ⟨u, v⟩ is an ordered pair, so the matrix is no longer symmetric.", "جهت‌دار: هر یال ⟨u, v⟩ یک زوج مرتب است، پس ماتریس دیگر متقارن نیست.")
          : L("Undirected: (u, v) and (v, u) are the same edge, so the matrix is symmetric. Matrix: Θ(V²) space, O(1) edge test. Lists: Θ(V + E) space, the better choice for sparse graphs.", "بدون جهت: (u, v) و (v, u) یک یال‌اند، پس ماتریس متقارن است. ماتریس: فضای Θ(V²) و آزمون یال در O(1). لیست‌ها: فضای Θ(V + E)، انتخاب بهتر برای گراف‌های خلوت.")}
      </p>
    </Panel>
  );
}

function WalkLab() {
  const { L } = useLang();
  const mod = getModule("graphs");
  const [kind, setKind] = useState<"bfs" | "dfs">("bfs");
  const [start, setStart] = useState({ bfs: 1, dfs: 0 }); // s and u, as on the slides
  const g = kind === "bfs" ? BFS_G : DFS_G, s = start[kind], name = (v: number) => g.names![v];
  const frames = useMemo(() => (kind === "bfs" ? bfs(BFS_G, s) : dfs(DFS_G, s)), [kind, s]);
  const p = usePlayer(frames, 1.5);
  const f = p.f;
  const treeIdx = new Set(f.tree.map(([u, v]) => g.edges.findIndex(([a, b]) => (a === u && b === v) || (!g.directed && a === v && b === u))));
  return (
    <Panel title={L("Breadth-first and depth-first search", "پیمایش سطحی و عمقی گراف")}
      right={<Segmented value={kind} onChange={setKind} color={mod.hex} options={[{ value: "bfs", label: L("BFS (queue)", "BFS (صف)") }, { value: "dfs", label: L("DFS (stack)", "DFS (پشته)") }]} />}>
      <p className="mb-2 text-xs text-dim">{kind === "bfs"
        ? L("The graph of slides 230-231, from source s. Click a vertex to start from it. Neighbours are taken in alphabetical order.", "گراف اسلایدهای ۲۳۰ و ۲۳۱، از مبدأ s. برای شروع از یک رأس روی آن کلیک کنید. همسایه‌ها به ترتیب الفبایی بررسی می‌شوند.")
        : L("The directed graph of slides 232-233. DFS starts at the clicked vertex, then restarts from every vertex still unvisited (w on the slides). d/f are discovery and finish times. The z → z self-loop is in the slide's figure even though slide 228 rules such edges out.", "گراف جهت‌دار اسلایدهای ۲۳۲ و ۲۳۳. DFS از رأس انتخاب‌شده شروع می‌شود و سپس از هر رأسی که هنوز دیده نشده دوباره آغاز می‌کند (روی اسلاید w). d/f زمان کشف و پایان است. طوقهٔ z → z در شکل اسلاید هست، هرچند اسلاید ۲۲۸ چنین یالی را مجاز نمی‌داند.")}</p>
      <GraphView g={g} onVertex={(v) => setStart({ ...start, [kind]: v })}
        vFill={(v) => (v === f.cur ? C.compare : f.order.includes(v) ? mod.hex : f.pending.includes(v) ? C.pivot : v === s ? C.done : undefined)}
        eStroke={(i) => (treeIdx.has(i) ? mod.hex : undefined)} />
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <div className="mb-1 text-xs text-dim">{kind === "bfs" ? L("queue (front first)", "صف (ابتدا در چپ)") : L("recursion stack (top first)", "پشتهٔ بازگشت (بالا در چپ)")}</div>
          <Cells a={f.pending.map(name)} index={false} colorOf={() => C.pivot} />
        </div>
        <div>
          <div className="mb-1 text-xs text-dim">{L("visit order", "ترتیب ملاقات")}</div>
          <Cells a={f.order.map(name)} index={false} colorOf={() => mod.hex} />
        </div>
      </div>
      {f.time && (
        <div dir="ltr" className="mt-3 flex flex-wrap gap-x-4 gap-y-1 font-mono text-sm text-mute">
          {f.time.map(([d, t], v) => <span key={v}><b className="text-ink">{name(v)}</b> {d || ""}/{t || ""}</span>)}
        </div>
      )}
      <div className="mt-3"><PlayerBar p={p} color={mod.hex} maxSpeed={6} /></div>
    </Panel>
  );
}

export default function Graphs() {
  const mod = getModule("graphs");
  const { L } = useLang();
  return (
    <div>
      <ModuleHeader mod={mod}>
        {L(
          "A graph G = (V, E) is a finite, non-empty set of vertices and a set of edges between them. Searching a graph means following its edges systematically to reach its vertices, the basis of almost every graph algorithm.",
          "گراف G = (V, E) شامل مجموعه‌ای متناهی و ناتهی از رئوس و مجموعه‌ای از یال‌های بین آن‌هاست. جستجوی گراف یعنی دنبال کردن نظام‌مند یال‌ها برای رسیدن به رئوس، که پایهٔ تقریباً همهٔ الگوریتم‌های گراف است.",
        )}
      </ModuleHeader>
      <Section mod={mod} num="8.1" title={L("Vocabulary", "اصطلاحات گراف")}
        lead={L("The course's graphs have no self-loops (an edge from a vertex to itself) and no repeated edges. In an undirected graph (u, v) and (v, u) are the same edge; in a directed graph ⟨u, v⟩ is an ordered pair from tail u to head v.", "گراف‌های این درس طوقه (یالی از یک رأس به خودش) و یال تکراری ندارند. در گراف بدون جهت (u, v) و (v, u) یک یال‌اند؛ در گراف جهت‌دار ⟨u, v⟩ یک زوج مرتب از ابتدای u به انتهای v است.")}>
        <Vocabulary />
        <CompleteGraph />
      </Section>
      <Section mod={mod} num="8.2" title={L("Representing a graph", "نمایش گراف")}>
        <Representations />
      </Section>
      <Section mod={mod} num="8.3" title={L("BFS and DFS", "پیمایش سطحی (BFS) و عمقی (DFS)")}
        lead={L("BFS expands vertices in order of distance (in edges) from the start, using a queue. DFS follows one branch as deep as it goes before backing up, using recursion or a stack. Both take O(V + E) with adjacency lists.", "BFS رئوس را به ترتیب فاصله (تعداد یال) از مبدأ با کمک صف گسترش می‌دهد. DFS یک شاخه را تا جایی که می‌شود عمیق دنبال می‌کند و بعد برمی‌گردد، با بازگشت یا پشته. هر دو با لیست مجاورت O(V + E) زمان می‌برند.")}>
        <WalkLab />
      </Section>
      <Section mod={mod} id="grid" num="8.4" title={L("Shortest paths: BFS, Dijkstra and A*", "کوتاه‌ترین مسیر: BFS، دایکسترا و A*")}
        lead={L("On a grid, cells are vertices and neighbouring cells share an edge. With unit costs BFS already finds shortest paths; once some cells cost more, Dijkstra's priority queue is needed, and A* adds a heuristic that pulls the search toward the target. This is project 03's visualizer, with project 01's A*; the slides end with DFS, so this section and the next go beyond them.", "روی شبکه، خانه‌ها رأس هستند و خانه‌های مجاور یک یال مشترک دارند. با هزینهٔ واحد، BFS کوتاه‌ترین مسیر را پیدا می‌کند؛ وقتی هزینهٔ بعضی خانه‌ها بیشتر باشد صف اولویت دایکسترا لازم است و A* یک تابع ابتکاری اضافه می‌کند که جستجو را به سمت مقصد می‌کشد. این همان نمایش پروژهٔ ۰۳ است، همراه با A* پروژهٔ ۰۱؛ اسلایدها با DFS تمام می‌شوند، پس این بخش و بخش بعد فراتر از آن‌هاست.")}>
        <GridLab color={mod.hex} />
      </Section>
      <Section mod={mod} id="mst" num="8.5" title={L("Minimum spanning trees and union-find", "درخت پوشای کمینه و union-find")}
        lead={L("Connect every vertex at the least total edge weight. Kruskal takes edges cheapest first and keeps one only if it joins two different components, which a union-find structure answers almost instantly.", "همهٔ رئوس را با کمترین مجموع وزن یال‌ها به هم وصل کن. کراسکال یال‌ها را از ارزان‌ترین برمی‌دارد و فقط وقتی نگهشان می‌دارد که دو مؤلفهٔ متفاوت را به هم وصل کنند؛ ساختار union-find این را تقریباً فوراً پاسخ می‌دهد.")}>
        <KruskalLab color={mod.hex} />
        <Callout title={L("Why greedy works here", "چرا روش حریصانه این‌جا جواب می‌دهد")} tone="idea">
          {L("The cut property: for any split of the vertices into two groups, the lightest edge crossing the split belongs to some minimum spanning tree. Every edge Kruskal keeps is the lightest edge across the cut between its two components.", "ویژگی برش: برای هر تقسیم رئوس به دو گروه، سبک‌ترین یالی که از این برش می‌گذرد در یک درخت پوشای کمینه هست. هر یالی که کراسکال نگه می‌دارد سبک‌ترین یال برش بین دو مؤلفه‌اش است.")}
        </Callout>
      </Section>
    </div>
  );
}
