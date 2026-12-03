# 06 · Union-Find (Disjoint Set) + Kruskal's MST

Union-find with the two classic optimizations — **path compression** and
**union by size** — plus Kruskal's minimum spanning tree built directly on
its `union()` return value, cross-validated against Prim's algorithm. Two
crippled variants (`RankOnlyUnionFind`, `NaiveUnionFind`) exist so the
benchmark can show what each optimization buys.

## How to run

```bash
From the repository root (C++20, CMake ≥ 3.20; GoogleTest is fetched automatically):

```bash
cmake -S . -B build -G Ninja
cmake --build build
ctest --test-dir build -R "UnionFind|TreeShape|Kruskal|Prim"   # 22 tests
./build/06-union-find-kruskal/uf_benchmark                      # per-op cost vs n, three variants
./build/06-union-find-kruskal/uf_demo_dynamic_connectivity      # incremental connectivity demo + plot
```

## Files

| File | Purpose |
|---|---|
| `src/union_find.hpp` | `UnionFind` (compression + size), `RankOnlyUnionFind`, `NaiveUnionFind` |
| `src/kruskal.hpp` | `kruskal_mst` (sort + union-find sweep) and `prim_mst` (independent cross-check) |
| `apps/benchmark.cpp` | per-operation cost for n = 10⁴…10⁷ across the three variants |
| `apps/demo_dynamic_connectivity.cpp` | the optional extension: connectivity queries over an edge-addition stream |
| `tests/*.cpp` | GoogleTest suites |

## Complexity of each core operation

| Operation | Time (amortized) | Notes |
|---|---|---|
| `find` | O(α(n)) | two-pass path compression, iterative |
| `union` | O(α(n)) | union by size; returns whether a merge happened |
| `connected` | O(α(n)) | two finds |
| Kruskal MST | O(E log E + E·α(V)) | the E log E is just the sort |

## Inverse-Ackermann in practical terms

The amortized cost of `find`/`union` with both optimizations is O(α(n)),
where α is the inverse of the Ackermann function A(1,1)=3, A(2,2)=7,
A(3,3)=61, A(4,4)=2^(2^(2^65536))−3 … α(n) is the *number of times you must
apply log₂ to n before it drops below 1*. Practical translation:

> α(n) ≤ 4 for every n ≤ 2^65536 — a number with 19,729 digits. No computer
> can hold enough elements for α(n) to reach 5.

So "O(α(n)) amortized" reads, for any real workload, as **a small constant**
— which is exactly what the benchmark shows. The bound's proof (Tarjan 1975)
is a potential-function argument, far beyond this README; the *shape* of why
is testable, and is: union-by-size means a node's depth only grows when its
tree at least doubles (≤ log₂ n depth), and compression flattens every path
it touches — together the total work telescopes down to near-constant.

## Results

![scaling](plots/uf_scaling.png)
![dynamic connectivity](plots/dynamic_connectivity.png)

Per-operation time (random unions + queries, seeded, this machine):

| n | compression+size | rank-only | naive |
|---|---|---|---|
| 10 000 | 0.025 µs | 0.024 µs | 0.029 µs |
| 100 000 | 0.024 µs | 0.027 µs | 0.042 µs |
| 1 000 000 | 0.068 µs | 0.070 µs | (skipped) |
| 10 000 000 | 0.125 µs | 0.137 µs | (skipped) |

**Reading it honestly.** In C++ the per-op cost is tens of nanoseconds, so
beyond 10⁵ elements the arrays no longer fit in cache and the growth you see
for *both* optimized variants is memory latency, not algorithmic cost. The
naive variant is already 1.7× slower than compression+size at 10⁵ and is
skipped beyond that. The random
workload *understates* the naive variant's problem: random unions rarely
build deep chains. The worst case needs adversarial order, and the test
suite builds exactly that — `union(i+1, i)` for i = 0..n−2 produces a parent
chain of depth **n−1 in the naive variant vs ≤ 3 with compression**
(n = 2000), a 3-orders-of-magnitude structural gap that any subsequent find
pays. Rank-only sits between: logarithmic depth without compression, and it
actually beats compression+size at n = 10⁴ on cache-friendliness before
losing the lead as trees get deeper.

## Kruskal's MST

`union()` returning True iff two components merged *is* the cycle test — no
separate bookkeeping. The sweep keeps every accepted edge and stops early
after n−1 of them. Verified against an independent lazy Prim implementation:

- total MST weight agrees on 40 random graphs (including parallel edges,
  self-loops, negative weights, and disconnected graphs — where the
  comparison is Kruskal's forest vs Prim summed per component);
- chosen edges always form an acyclic spanning tree (or forest);
- self-loops are never chosen; the cheapest parallel edge always wins;
- MST handles **negative weights** fine (unlike shortest paths — nice
  contrast with project 01).

## Dynamic connectivity (the optional extension)

`apps/demo_dynamic_connectivity.cpp` replays an edge-addition stream: 11 roads
come online between 8 districts; after each, the component count updates in
O(α(n)) and redundant roads are flagged ("already connected"). A 10,000-node
random stream then plots the component-count decay — 43,634 random edges to
reach a single connected component, with the classic fast-then-slow collapse
shape.

## Assumptions

- Nodes are dense ints 0..n−1 (a dict-based wrapper would trade constant
  factors for generality — not needed here).
- MST edge weights are numeric; ties break deterministically by (weight, u, v)
  so a given input always yields the same edge set (tested).
