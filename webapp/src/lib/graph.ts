// Graphs: BFS/DFS on a small adjacency-list graph (slides 217-233), grid pathfinding
// (port of 03-algorithm-visualizer, plus A* as in 01-shortest-paths) and union-find / Kruskal (06).

/* ───────────── small graphs ───────────── */

export interface Graph {
  n: number;
  pos: [number, number][]; // drawing position
  edges: [number, number, number?][]; // u, v, weight
  directed?: boolean;
  names?: string[]; // vertex labels, e.g. the slides' letters
}

export function adjacency(g: Graph): number[][] {
  const adj: number[][] = Array.from({ length: g.n }, () => []);
  for (const [u, v] of g.edges) {
    adj[u].push(v);
    if (!g.directed) adj[v].push(u);
  }
  adj.forEach((l) => l.sort((a, b) => a - b)); // visit neighbours in increasing order, like the slides
  return adj;
}

export interface WalkFrame {
  cur: number; // vertex being expanded, -1 = none
  order: number[]; // visit order so far
  pending: number[]; // queue (BFS) or stack (DFS) contents, front/top first
  tree: [number, number][]; // discovery edges
  time?: [number, number][]; // DFS discovery / finish times, 0 = not yet
}

export function bfs(g: Graph, s: number): WalkFrame[] {
  const adj = adjacency(g), seen = new Array(g.n).fill(false), order: number[] = [], tree: [number, number][] = [];
  const q = [s];
  seen[s] = true;
  const out: WalkFrame[] = [{ cur: -1, order: [], pending: [s], tree: [] }];
  for (let h = 0; h < q.length; h++) {
    const u = q[h];
    order.push(u);
    for (const v of adj[u])
      if (!seen[v]) {
        seen[v] = true;
        q.push(v);
        tree.push([u, v]);
      }
    out.push({ cur: u, order: [...order], pending: q.slice(h + 1), tree: [...tree] });
  }
  out.push({ cur: -1, order: [...order], pending: [], tree: [...tree] });
  return out;
}

/**
 * DFS(G) as on slides 232-233: recursive visit from s, then from every vertex still unvisited, in order.
 * `pending` shows the recursion stack; `time` holds the discovery / finish stamps d/f.
 */
export function dfs(g: Graph, s: number): WalkFrame[] {
  const adj = adjacency(g), seen = new Array(g.n).fill(false), order: number[] = [], tree: [number, number][] = [];
  const stack: number[] = [], time: [number, number][] = Array.from({ length: g.n }, () => [0, 0]);
  let clock = 0;
  const frame = (cur: number) => ({ cur, order: [...order], pending: [...stack], tree: [...tree], time: time.map((t) => [...t] as [number, number]) });
  const out: WalkFrame[] = [{ ...frame(-1), pending: [s] }];
  const go = (u: number) => {
    seen[u] = true;
    time[u][0] = ++clock;
    order.push(u);
    stack.unshift(u);
    out.push(frame(u));
    for (const v of adj[u])
      if (!seen[v]) {
        tree.push([u, v]);
        go(v);
        out.push(frame(u));
      }
    stack.shift();
    time[u][1] = ++clock;
    out.push(frame(u));
  };
  for (const v of [s, ...adj.keys()]) if (!seen[v]) go(v);
  out.push(frame(-1));
  return out;
}

/* ───────────── grid pathfinding ───────────── */

export const FREE = 0, WALL = 1, MUD = 2;
export const cellCost = (c: number) => (c === FREE ? 1 : c === MUD ? 5 : Infinity);

export interface Grid {
  cells: number[];
  cols: number;
  rows: number;
  start: number;
  target: number;
}

export type GridEvent = { t: "frontier"; v: number } | { t: "visit"; v: number; d: number } | { t: "done"; path: number[] | null };
export type PathAlgo = "bfs" | "dfs" | "dijkstra" | "astar";

/** Neighbours in a fixed order (up, right, down, left) so animations are reproducible. */
export function gridNeighbors(i: number, cols: number, rows: number): number[] {
  const r = Math.floor(i / cols), c = i % cols, out: number[] = [];
  if (r > 0) out.push(i - cols);
  if (c + 1 < cols) out.push(i + 1);
  if (r + 1 < rows) out.push(i + cols);
  if (c > 0) out.push(i - 1);
  return out;
}

function buildPath(prev: number[], s: number, t: number): number[] | null {
  if (t !== s && prev[t] === -1) return null;
  const p: number[] = [];
  for (let u = t; u !== -1; u = prev[u]) p.push(u);
  return p.reverse();
}

/** Minimal binary min-heap on [key, value] pairs. */
export class MinHeap {
  private a: [number, number][] = [];
  get size() {
    return this.a.length;
  }
  push(x: [number, number]) {
    const a = this.a;
    a.push(x);
    for (let i = a.length - 1; i > 0; ) {
      const p = (i - 1) >> 1;
      if (a[p][0] <= a[i][0]) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop(): [number, number] {
    const a = this.a, top = a[0], last = a.pop()!;
    if (a.length) {
      a[0] = last;
      for (let i = 0; ; ) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (r < a.length && a[r][0] < a[m][0]) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
}

export function pathTrace(algo: PathAlgo, g: Grid): GridEvent[] {
  const N = g.cells.length, out: GridEvent[] = [], prev = new Array(N).fill(-1);
  const nb = (u: number) => gridNeighbors(u, g.cols, g.rows).filter((v) => g.cells[v] !== WALL);
  const done = () => {
    out.push({ t: "done", path: buildPath(prev, g.start, g.target) });
    return out;
  };
  if (algo === "bfs") {
    const seen = new Array(N).fill(false), q = [g.start];
    seen[g.start] = true;
    out.push({ t: "frontier", v: g.start });
    for (let h = 0; h < q.length; h++) {
      const u = q[h];
      out.push({ t: "visit", v: u, d: 0 });
      if (u === g.target) return done();
      for (const v of nb(u))
        if (!seen[v]) {
          seen[v] = true;
          prev[v] = u;
          q.push(v);
          out.push({ t: "frontier", v });
        }
    }
  } else if (algo === "dfs") {
    const seen = new Array(N).fill(false), st = [g.start];
    while (st.length) {
      const u = st.pop()!;
      if (seen[u]) continue;
      seen[u] = true;
      out.push({ t: "visit", v: u, d: 0 });
      if (u === g.target) return done();
      const ns = nb(u);
      for (let k = ns.length - 1; k >= 0; k--)
        if (!seen[ns[k]]) {
          prev[ns[k]] = u;
          st.push(ns[k]);
          out.push({ t: "frontier", v: ns[k] });
        }
    }
  } else {
    // Dijkstra, or A* with the Manhattan heuristic (admissible: every step costs at least 1)
    const tr = Math.floor(g.target / g.cols), tc = g.target % g.cols;
    const hfn = algo === "astar" ? (v: number) => Math.abs(Math.floor(v / g.cols) - tr) + Math.abs((v % g.cols) - tc) : () => 0;
    const dist = new Array(N).fill(Infinity), closed = new Array(N).fill(false), heap = new MinHeap();
    dist[g.start] = 0;
    heap.push([hfn(g.start), g.start]);
    while (heap.size) {
      const [, u] = heap.pop();
      if (closed[u]) continue; // stale entry (lazy deletion)
      closed[u] = true;
      out.push({ t: "visit", v: u, d: dist[u] });
      if (u === g.target) return done();
      for (const v of nb(u)) {
        const nd = dist[u] + cellCost(g.cells[v]);
        if (nd < dist[v]) {
          dist[v] = nd;
          prev[v] = u;
          heap.push([nd + hfn(v), v]);
          out.push({ t: "frontier", v });
        }
      }
    }
  }
  out.push({ t: "done", path: null });
  return out;
}

export const pathCost = (g: Grid, p: number[]) => p.slice(1).reduce((s, v) => s + cellCost(g.cells[v]), 0);

/* ───────────── union-find + Kruskal (06-union-find-kruskal) ───────────── */

export class UnionFind {
  parent: number[];
  size: number[];
  constructor(n: number) {
    this.parent = Array.from({ length: n }, (_, i) => i);
    this.size = new Array(n).fill(1);
  }
  /** Find with path compression: every node on the way is re-pointed at the root. */
  find(x: number): number {
    let r = x;
    while (this.parent[r] !== r) r = this.parent[r];
    while (this.parent[x] !== r) [this.parent[x], x] = [r, this.parent[x]];
    return r;
  }
  /** Union by size: the smaller tree hangs under the larger root. Returns false if already joined. */
  union(a: number, b: number): boolean {
    let ra = this.find(a), rb = this.find(b);
    if (ra === rb) return false;
    if (this.size[ra] < this.size[rb]) [ra, rb] = [rb, ra];
    this.parent[rb] = ra;
    this.size[ra] += this.size[rb];
    return true;
  }
}

export interface KruskalFrame {
  edge: number; // index into sorted edges, -1 before start
  taken: number[]; // indices of MST edges so far
  rejected: number[];
  parent: number[];
}

export function kruskal(g: Graph): { sorted: [number, number, number][]; frames: KruskalFrame[]; weight: number } {
  const sorted = g.edges.map(([u, v, w]) => [u, v, w ?? 1] as [number, number, number]).sort((a, b) => a[2] - b[2]);
  const uf = new UnionFind(g.n), taken: number[] = [], rejected: number[] = [];
  const frames: KruskalFrame[] = [{ edge: -1, taken: [], rejected: [], parent: [...uf.parent] }];
  let weight = 0;
  sorted.forEach(([u, v, w], i) => {
    if (uf.union(u, v)) {
      taken.push(i);
      weight += w;
    } else rejected.push(i);
    frames.push({ edge: i, taken: [...taken], rejected: [...rejected], parent: [...uf.parent] });
  });
  return { sorted, frames, weight };
}

/** Prim's algorithm, used only as an independent check of Kruskal's total weight. */
export function primWeight(g: Graph): number {
  const inT = new Array(g.n).fill(false), best = new Array(g.n).fill(Infinity);
  best[0] = 0;
  let total = 0;
  for (let k = 0; k < g.n; k++) {
    let u = -1;
    for (let v = 0; v < g.n; v++) if (!inT[v] && (u < 0 || best[v] < best[u])) u = v;
    if (best[u] === Infinity) return NaN; // disconnected
    inT[u] = true;
    total += best[u];
    for (const [a, b, w = 1] of g.edges) {
      if (a === u && !inT[b]) best[b] = Math.min(best[b], w);
      if (b === u && !inT[a]) best[a] = Math.min(best[a], w);
    }
  }
  return total;
}
