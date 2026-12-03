# 07 · Route Planner — A* on a Real Map

Takes two real-world coordinates in central Cologne, snaps them to the
nearest intersection of the **real OpenStreetMap road network**, and finds
the walking route with A* using a **haversine heuristic** — then proves the
heuristic's worth by racing plain Dijkstra on identical queries.

## Files

| File | Purpose |
|---|---|
| `src/road_graph.hpp` | Overpass fetch (via the system `curl`), OSM→graph parser, haversine, largest-component pruning, JSON cache, nearest-node snapping |
| `src/search.hpp` | A* and Dijkstra sharing one search engine; the *only* difference is the priority (f = g+h vs f = g) |
| `apps/plan_route.cpp` | CLI: snap coordinates, run both, print expansion comparison, write an offline PNG plot |
| `tests/test_route_planner.cpp` | 17 GoogleTest cases (offline; uses the bundled network) |
| `data/cologne_center_road_network.json` | Bundled real network (5,458 intersections) — everything runs offline after the one-time fetch |
| `outputs/route_plot.png` | Showcase route visualization (the interactive map is in [`webapp/`](../webapp/), chapter 09) |

## How to run

```bash
cmake -S .. -B ../build -G Ninja && cmake --build ../build
ctest --test-dir ../build -R "Haversine|HandGraph|RealNetwork|Parser"   # 17 tests (offline)
../build/07-route-planner/plan_route            # default: main station → Rhine promenade
../build/07-route-planner/plan_route --lat1 .. --lon1 .. --lat2 .. --lon2 ..   # your own pair
```

The first run (if the cached graph is missing) downloads the bbox
(50.934–50.947 N, 6.948–6.968 E — ~1.4 km² around the cathedral) from the
Overpass API using the system `curl`, and caches it as JSON; later runs are
fully offline. Output: `route_plot.png` is rendered offline by `common/plot.cpp` in a local metric
projection (meters east/north of the start).

## The heuristic, and why it is admissible

`h(u) = haversine(u, target)` — the great-circle distance. Every edge weight
is the haversine length of a real road segment, and no road between two
points can be shorter than the straight line joining them, so h never
overestimates. It is also *consistent* (triangle inequality), which is what
lets the closed set be trusted. Cost model: **walking**, so `oneway` is
ignored and every way contributes two directed edges — the graph is honestly
undirected.

## Complexity

| Operation | Time | Space |
|---|---|---|
| A* / Dijkstra query | O(E log V) worst; A* expands far less in practice | O(V) |
| snap to nearest intersection | O(V) straight-line scan | O(1) |
| graph parse / prune | O(V + E) | O(V + E) |

## Results (measured on this machine, bundled network)

Showcase route — Köln Hauptbahnhof → Rhine promenade (861 m, 62
intersections):

| algorithm | nodes expanded | cost |
|---|---|---|
| A* (haversine) | **918** | 861 m |
| Dijkstra | 3 345 | 861 m (identical, as optimality demands) |

Over 20 random source/target pairs (seeded; `std::mt19937`): Dijkstra expands
a **median 4.8× more nodes** than A* (min 1.9×, max 19.5×; the original
Python run drew different pairs and saw median 3.3×). Why not more? The
haversine heuristic is loose in a dense medieval street grid: real walking
distance between nearby intersections often exceeds the straight line by
30–60% (blocks, diagonals), so A* still explores a wide cone around the
straight line. The showcase route — straight down the riverfront — is where
the heuristic is nearly exact, and there A* expands 27% of Dijkstra's nodes.

![route](outputs/route_plot.png)

## What the tests verify

- **haversine**: known distances (1° latitude ≈ 111.19 km, 1° longitude at
  the equator, symmetry, zero case).
- **optimality**: A* cost == Dijkstra cost on a hand-built metric grid (with
  a removed centre forcing detours) and on 10 random real-network pairs;
  returned paths are real walks whose weights sum to the cost.
- **admissibility**: for 300 sampled nodes on the real network,
  haversine-to-target ≤ true network distance (full-SSSP Dijkstra from the
  target; undirected so distances are symmetric).
- **expansions**: A* ≤ Dijkstra on every query (guaranteed for a consistent
  heuristic), and strictly fewer on ≥ 10 of 15 real pairs.
- **parser**: walkable-filter, orphan/truncated-node dropping, edge weights
  equal to segment haversine lengths.

## Assumptions / notes

- **Pedestrian routing** — `oneway` is ignored; motorways/trunk excluded,
  footways/paths/steps included.
- **Largest connected component only**: the raw extract contains
  disconnected scraps (park paths cut by the bbox); pruning drops 160 of
  5,618 nodes. A query between components would have no answer anyway.
- Edge weights are straight-line segment lengths — no elevation, no
  crossings/traffic lights; fine for comparing algorithms, optimistic as a
  real walking time.
- Requires network access (and `curl` on the PATH) only for the first download
  (or `--graph` your own JSON); the offline PNG needs nothing else. The
  download path is not exercised by the automated tests (they cover the
  parser on fixtures).
