# 03 · Interactive Algorithm Visualizer

The sorting and pathfinding **algorithms in C++** (`src/algorithms.hpp`),
each recording a trace of every elementary step, with a GoogleTest suite that
checks those traces against brute-force references.

> The interactive page moved to the course webapp ([`webapp/`](../webapp/),
> chapters 02 *Sorting* and 08 *Graphs*), which runs a frame-for-frame
> TypeScript port of these traces in the browser, so no server is needed.
> This folder keeps the reference implementation and its tests.

## What it covers

**Sorting**: bubble sort, merge sort, quicksort (Lomuto partition). Each frame
holds the current array, the compared pair, the written/swapped indices, the
quicksort pivot and a per-index "final position" flag.

**Pathfinding**: BFS, DFS, Dijkstra on a grid of free, wall and "mud"
(weight 5) cells. The trace is a stream of frontier / visit / done events.

The grid *is* a graph — cells are nodes, shared borders are edges — so
painting edits the graph itself (walls remove edges, mud multiplies edge
costs). Dijkstra routes around mud while BFS/DFS ignore cost: run both on the
same maze to see the difference.

## How to run

```bash
cmake -S .. -B ../build -G Ninja && cmake --build ../build
ctest --test-dir ../build -R "Sorting|Pathfinding|MinHeapTest"   # 12 tests
cd ../webapp && npm install && npm run dev                         # the interactive page
```

| File | Purpose |
|---|---|
| `src/algorithms.hpp` | Bubble / merge / quick sort traces; BFS / DFS / Dijkstra grid traces; `MinHeap` |
| `tests/test_algorithms.cpp` | GoogleTest suite over the traces |

Tests (GoogleTest) exercise the traces:
- every sorting frame is a permutation of the input (swap-based algorithms)
  or drawn from its value set (merge sort's write-back phase), and the final
  frame is sorted with truthful `sorted` flags that only ever grow,
- BFS path length equals the hand-computed shortest hop count; Dijkstra's
  path cost matches an independent Bellman-Ford-style reference on 25 random
  weighted mazes and its settle order is non-decreasing in distance,
- sealed targets report no path; `start == target` returns `[start]`,
- malformed grids and unknown algorithm names are rejected.

## Complexity of the algorithms shown

| Algorithm | Time | Space | Notes |
|---|---|---|---|
| Bubble sort | O(n²) compares/swaps | O(1) | one clean pass ⇒ early exit |
| Merge sort | O(n log n) | O(n) aux | writes shown as red cells |
| Quicksort | O(n log n) avg, O(n²) worst | O(log n) stack | last-element pivot |
| BFS | O(V+E) | O(V) | shortest path in *hops* |
| DFS | O(V+E) | O(V) | finds *a* path, not a short one |
| Dijkstra | O((V+E) log V) | O(V) | lazy-deletion binary heap |

## Design notes

- Each algorithm emits one frame/event per elementary operation, so the
  animation is a direct trace of the algorithm's real execution, and the
  tests inspect the same traces. The webapp's TypeScript port
  (`webapp/src/lib/sorts.ts`, `graph.ts`) follows the same frame rules.
- Dijkstra uses an array-backed binary min-heap with lazy deletion (no
  decrease-key); stale heap entries are skipped on pop.
- Path cost counts the cells *entered* (the start cell is free).

## Assumptions / limitations

- Dijkstra's mud weight is fixed at 5× open-cell cost.
