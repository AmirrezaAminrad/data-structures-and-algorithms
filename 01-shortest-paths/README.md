# 01 · Shortest-Path Benchmark Suite

Dijkstra, Bellman-Ford, A* and Johnson's algorithm implemented from scratch in C++20 on
one shared graph representation, benchmarked across four graph families, with
empirical runtimes plotted against theoretical Big-O curves.

## What's here

| File | Purpose |
|---|---|
| `src/graph.hpp` | Shared directed weighted graph (adjacency list over dense int ids + optional node coordinates) |
| `src/generators.hpp` | Deterministic generators: sparse, dense, negative-weight (cycle-free), k×k grid |
| `src/algorithms.hpp` | The four algorithms + negative-cycle detection, all returning visit counters |
| `apps/benchmark.cpp` | Runs every (algorithm × family × size) cell, writes `results/benchmark_results.json` |
| `apps/plot_results.cpp` | Renders the plots below (empirical vs anchored Big-O curves) with `common/plot.cpp` |
| `tests/test_algorithms.cpp` | 21 GoogleTest cases; every algorithm is cross-validated against a Floyd-Warshall reference |

## How to run

```bash
cmake -S .. -B ../build -G Ninja && cmake --build ../build
ctest --test-dir ../build -R "SingleSource|NegativeCycles|AStar|Johnsons"   # correctness (fast)
../build/01-shortest-paths/sp_benchmark      # ~15 s; writes results/benchmark_results.json
../build/01-shortest-paths/sp_plot_results   # writes plots/*.png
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
- **Timing**: `std::chrono::steady_clock`, best-of-N (N up to 5, until ~0.3 s spent) —
  the minimum is the least noisy estimator of true cost.
- **Sizes** (all with fixed seeds): sparse V∈[1 000, 128 000] with m=4V;
  dense V∈[100, 800] with m≈V²/4; negative-weight V∈[500, 8 000]; grid
  k∈[50, 400] (V = k²). Bellman-Ford single-source is capped at V=4000
  (sparse) / 600 (dense) / 4000 (negative), repeated Bellman-Ford at V=400 —
  its O(V²·E) cost would otherwise dominate the whole suite; the caps are
  visible in the plots. Single-source runs start from the node with the most
  out-edges so an isolated node 0 cannot turn a run into a no-op.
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

Raw numbers: `results/benchmark_results.json` (58 measurements).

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
| sparse sssp | 4 000 | 15 993 | 0.42 ms | 0.20 ms | — | — | — |
| sparse sssp | 128 000 | 511 997 | 31.0 ms | capped | — | — | — |
| dense sssp | 600 | 90 097 | 0.17 ms | 0.56 ms | — | — | — |
| negative sssp | 4 000 | 11 996 | invalid | 0.23 ms | invalid | — | — |
| grid s-t | 160 000 | 638 400 | 16.9 ms | — | 21.5 ms | — | — |
| sparse all-pairs | 1 600 | 6 398 | 264 ms (repeated) | — | — | 282 ms | — |
| negative all-pairs | 400 | 1 197 | invalid | invalid | invalid | 12.8 ms | 5.7 ms |

## Empirical results vs theory — where and why they diverge

1. **Bellman-Ford runs nowhere near O(V·E) passes.** The O(V·E) bound assumes
   V−1 passes; the counters show early exit after only **4–13 passes** on
   every family (edge relaxations ÷ m: 8 passes at n=1000 sparse, 9 at 4000,
   4 at n=600 dense, 13 at n=4000 negative). After k passes all shortest
   paths of ≤ k edges are exact, and random graphs have small diameter — so
   convergence is fast and empirical BF tracks ~k·E, not V·E. The dashed
   O(V·E) theory curve in the plots visibly pulls away from the measurements.
   On sparse graphs this makes BF *faster* than Dijkstra in C++ (0.20 vs
   0.42 ms at n=4000): a flat scan of an edge array is cache-friendly and
   branch-predictable, while Dijkstra pays for heap traffic — even though BF
   does 9× more relaxations. Dijkstra only wins once density grows
   (dense n=600: 0.17 vs 0.56 ms).
2. **A* did *not* beat Dijkstra on weighted grids — it lost by ~25%.** Both
   settle ≈100% of the graph (A* 159 903 of 160 000 nodes at k=400; see
   `grid_expansions.png`): the Euclidean heuristic uses straight-line grid
   distance, which is admissible only because it is scaled by the *minimum*
   edge weight 1, while mean weights are ≈2.5 — a ~2.5× underestimate. A*
   with a loose heuristic explores nearly everything Dijkstra does but pays
   extra per node (f-values, closed-set checks, heuristic calls).
   Corner-to-corner also gives Dijkstra's early exit nothing to save: the
   target *is* the farthest node. Lesson: A* is only as good as its heuristic
   is *tight* (this is exactly why project 07 uses haversine on a road map,
   where the heuristic is nearly exact).
3. **Johnson's ≈ repeated Dijkstra + ~5%.** On non-negative weights both are
   V Dijkstra runs (identical heap-pop and relaxation counters); Johnson's
   only adds one Bellman-Ford pass for potentials. **On negative weights the
   textbook ordering inverts in C++:** repeated Bellman-Ford is ~2.2× *faster*
   than Johnson's (5.7 vs 12.8 ms at n=400) although it performs ~10× more
   relaxations (4.1 M vs 0.42 M). The early exit (finding 1) keeps BF to ~8.5
   passes per source, so its asymptotic V²·E cost never materialises, and its
   per-relaxation cost (~1.4 ns) is ~20× below a heap-based Dijkstra
   relaxation. (The earlier CPython version showed Johnson's winning 2–2.7×,
   because interpreter overhead made every relaxation cost about the same.)
   Counting *work* and measuring *time* disagree here — the reason both are
   recorded.
4. **Log-log slopes match theory where it matters.** Dijkstra's measured
   slope on sparse graphs tracks the anchored (V+E)·log V curve closely (the
   measured line bends up past V ≈ 30 000 as the working set leaves cache);
   on dense graphs it tracks E log V (E ≈ V²) — visibly steeper.

## Assumptions

- Graphs are **directed** (grid edges are added in both directions); nodes
  are dense ints 0..n−1 (grid node (row, col) = row·k + col); weights are `int64`, ≥ −8 (no negative
  cycles by construction in the negative family).
- `bellman_ford` assumes no negative cycle *reachable from the source*
  (checked separately via `has_negative_cycle`; undefined behaviour otherwise,
  documented in the header).
- A source not in the graph throws `std::out_of_range`; an unreachable/unlisted
  A* target returns an empty `cost` (`std::optional`). `johnsons` throws
  `std::invalid_argument` on a negative cycle.
- Timings are machine-dependent; shapes and ratios (the actual subject) are
  stable for fixed seeds.
