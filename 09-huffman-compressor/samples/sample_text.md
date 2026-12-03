# 01 · Shortest-Path Benchmark Suite

Dijkstra, Bellman-Ford, A* and Johnson's algorithm implemented from scratch on
one shared graph representation, benchmarked across four graph families, with
empirical runtimes plotted against theoretical Big-O curves.

## What's here

| File | Purpose |
|---|---|
| `graph.py` | Shared directed weighted graph (adjacency list + optional node coordinates) |
| `generators.py` | Deterministic generators: sparse, dense, negative-weight (cycle-free), k×k grid |
| `algorithms.py` | The four algorithms + negative-cycle detection, all returning visit counters |
| `benchmark.py` | Runs every (algorithm × family × size) cell, writes `results/benchmark_results.json` |
| `plot_results.py` | Renders the plots below (empirical vs anchored Big-O curves) |
| `tests/` | 21 pytest cases; every algorithm is cross-validated against a Floyd-Warshall reference |

## How to run

```bash
python -m pytest tests/ -q   # correctness (fast)
python benchmark.py          # ~1.5 min; writes results/benchmark_results.json
python plot_results.py       # writes plots/*.png
```

## Complexity of each core operation

| Algorithm | Task | Theoretical cost | Notes |
|---|---|---|---|
| Dijkstra | single-source (non-negative weights) | O((V+E) log V) | binary heap + lazy deletion |
| Dijkstra | point-to-point | O((V+E) log V) worst case | early-exits when target is settled |
| Bellman-Ford | single-source (negative weights OK) | O(V·E) | early exit when a pass changes nothing |
| A* | point-to-point | O(E) best, O((V+E) log V) worst | optimality needs an admissible heuristic |
| Johnson's | all pairs (negative weights OK) | O(V·E log V) | 1× Bellman-Ford + V× Dijkstra on reweighted graph |
| repeated Bellman-Ford | all pairs | O(V²·E) | the baseline Johnson's exists to beat |
| `has_negative_cycle` | detection | O(V·E) | Bellman-Ford from a virtual super-source |

## Benchmark design

- **Task definitions** (comparisons are only fair within one task): `sssp` =
  source to *all* nodes; `s-t` = point-to-point; `all-pairs` = every node as
  source. A* only appears in `s-t` (it is inherently point-to-point), next to
  Dijkstra with the same target and the same early exit.
- **Timing**: `time.perf_counter`, best-of-N (N up to 5, until ~0.3 s spent) —
  the minimum is the least noisy estimator of true cost.
- **Sizes** (all with fixed seeds): sparse V∈[250, 8000] with m=4V; dense
  V∈[100, 400] with m≈V²/4; negative-weight V∈[250, 2000]; grid k∈[25, 125]
  (V = k²). Bellman-Ford single-source is capped at V=1000 (sparse) / 300
  (dense), repeated Bellman-Ford at V=200 — its O(V²·E) cost would otherwise
  dominate the whole suite; the caps are the *point* and are visible in the
  all-pairs plot.
- **Counters**: every run also records heap pops, edge-relaxation attempts and
  settled nodes — work done, not just seconds.

### The negative-weight family

An i.i.d. "25% of edges negative" graph does not work at benchmark sizes: at
n=250 essentially *every* draw contains some negative cycle somewhere, so
regenerate-and-retry never terminates. Instead `negative_random` assigns each
node a random integer potential φ(v) ∈ [0, 8] and sets
w(u,v) = base(u,v) + φ(u) − φ(v). Around any cycle the φ terms telescope, so
every cycle's total weight equals its base sum, which is ≥ 0 — **provably no
negative cycles**, while ~15% of individual edges are still negative (enough
to make Dijkstra invalid). Verified by tests at n=300.

## Results

Raw numbers: `results/benchmark_results.json` (45 measurements).

![sparse sssp](plots/sparse_sssp.png)
![dense sssp](plots/dense_sssp.png)
![negative sssp](plots/negative_sssp.png)
![grid s-t](plots/grid_st.png)
![all pairs sparse](plots/allpairs_sparse.png)
![negative all pairs](plots/negative_allpairs.png)
![grid expansions](plots/grid_expansions.png)

Representative numbers (best-of-N wall clock, this machine):

| Family / task | n | m | Dijkstra | Bellman-Ford | A* | Johnson's | repeated-BF |
|---|---|---|---|---|---|---|---|
| sparse sssp | 1000 | 3 992 | 0.7 ms | 3.2 ms | — | — | — |
| sparse sssp | 8000 | 31 992 | 10.6 ms | capped | — | — | — |
| dense sssp | 400 | 40 127 | 2.8 ms | capped | — | — | — |
| negative sssp | 1000 | 2 995 | invalid | 3.2 ms | invalid | — | — |
| grid s-t | 15 625 | 62 000 | 20.1 ms | — | 27.2 ms | — | — |
| negative all-pairs | 200 | 597 | invalid | invalid | invalid | 26.0 ms | 70.8 ms |

## Empirical results vs theory — where and why they diverge

1. **Bellman-Ford runs nowhere near O(V·E) passes.** The O(V·E) bound assumes
   V−1 passes; the counters show early exit after only **3–12 passes** on
   every family (e.g. 8 passes at n=1000 sparse). After k passes all shortest
   paths of ≤ k edges are exact, and random graphs have small diameter — so
   convergence is fast and empirical BF tracks ~k·E, not V·E. The dashed
   O(V·E) theory curve in the plots visibly pulls away from the measurements.
2. **A* did *not* beat Dijkstra on weighted grids — it lost by ~35%.** Both
   settle ≈100% of the graph (see `grid_expansions.png`): the Euclidean
   heuristic uses straight-line grid distance, which is admissible only
   because it is scaled by the *minimum* edge weight 1, while mean weights
   are ≈2.5 — a ~2.5× underestimate. A* with a loose heuristic explores
   nearly everything Dijkstra does but pays extra per-node overhead (3-tuple
   heap entries, closed-set checks, heuristic calls). Corner-to-corner also
   gives Dijkstra's early exit nothing to save: the target *is* the farthest
   node, so every node is within the settled radius anyway. Lesson: A* is
   only as good as its heuristic is *tight* (this is exactly why project 07
   uses haversine on a road map, where the heuristic is nearly exact).
3. **Johnson's ≈ repeated Dijkstra + ~10–15%.** On non-negative weights both
   are V Dijkstra runs; Johnson's only adds one Bellman-Ford pass for
   potentials. Its real advantage shows on negative weights: 2.0× faster than
   repeated BF at n=50, 2.7× at n=200 and growing with V (repeated BF's curve
   in `negative_allpairs.png` is steeper). The measured gap is far smaller
   than the theoretical V/log V gap for the same reason as (1): BF's early
   exit hides most of its asymptotic cost on random graphs.
4. **Log-log slopes match theory where it matters.** Dijkstra's measured
   slope on sparse graphs tracks the anchored (V+E)·log V curve closely; on
   dense graphs it tracks E log V (E ≈ V²) — visibly steeper. The empirical
   curves are not straight lines but slightly convex, the signature of the
   log factor.

## Assumptions

- Graphs are **directed** (grid edges are added in both directions); nodes
  are ints or (row, col) tuples; weights are integers ≥ −8 (no negative
  cycles by construction in the negative family).
- `bellman_ford` assumes no negative cycle *reachable from the source*
  (checked separately via `has_negative_cycle`; undefined behaviour otherwise,
  documented in the docstring).
- A source not in the graph raises `KeyError`; an unreachable/unlisted A*
  target returns cost `None`.
- Timings are machine-dependent; shapes and ratios (the actual subject) are
  stable for fixed seeds.
