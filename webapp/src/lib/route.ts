// A* vs Dijkstra on a real road network (07-route-planner). The data file is the project's
// offline OpenStreetMap extract: {"nodes": {id: [lat, lon]}, "adj": {id: [[id, meters], ...]}}.
import { MinHeap } from "./graph.ts";

export interface RoadData {
  nodes: Record<string, [number, number]>;
  adj: Record<string, [string, number][]>;
}

export interface Road {
  lat: Float64Array;
  lon: Float64Array;
  adj: { to: number; m: number }[][];
}

export function loadRoad(d: RoadData): Road {
  const ids = Object.keys(d.nodes), index = new Map(ids.map((id, i) => [id, i]));
  const lat = new Float64Array(ids.length), lon = new Float64Array(ids.length);
  ids.forEach((id, i) => ([lat[i], lon[i]] = d.nodes[id]));
  const adj = ids.map((id) => (d.adj[id] ?? []).filter(([to]) => index.has(to)).map(([to, m]) => ({ to: index.get(to)!, m })));
  return { lat, lon, adj };
}

/** Great-circle metres: the edge weights and the (admissible, consistent) A* heuristic. */
export function haversine(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const r = 6371000, rad = Math.PI / 180;
  const p1 = lat1 * rad, p2 = lat2 * rad, dp = p2 - p1, dl = (lon2 - lon1) * rad;
  const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(a));
}

export interface RouteResult {
  path: number[];
  meters: number;
  expanded: number[]; // settle order
}

export function route(g: Road, s: number, t: number, astar: boolean): RouteResult {
  const N = g.lat.length, dist = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
  const hfn = (v: number) => (astar ? haversine(g.lat[v], g.lon[v], g.lat[t], g.lon[t]) : 0);
  const heap = new MinHeap(), expanded: number[] = [];
  dist[s] = 0;
  heap.push([hfn(s), s]);
  while (heap.size) {
    const [, u] = heap.pop();
    if (closed[u]) continue;
    closed[u] = 1;
    expanded.push(u);
    if (u === t) break;
    for (const { to, m } of g.adj[u]) {
      const nd = dist[u] + m;
      if (nd < dist[to]) {
        dist[to] = nd;
        prev[to] = u;
        heap.push([nd + hfn(to), to]);
      }
    }
  }
  const path: number[] = [];
  if (dist[t] < Infinity) for (let u = t; u !== -1; u = prev[u]) path.push(u);
  return { path: path.reverse(), meters: dist[t], expanded };
}

export function nearest(g: Road, lat: number, lon: number): number {
  let best = 0, bd = Infinity;
  for (let i = 0; i < g.lat.length; i++) {
    const d = (g.lat[i] - lat) ** 2 + ((g.lon[i] - lon) * Math.cos((lat * Math.PI) / 180)) ** 2;
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return best;
}
