# Data Structures & Algorithms Portfolio

Ten projects for a university DSA course, written in **C++20**, prioritizing
**correctness, clarity, and empirical validation of theoretical claims**.
Every project has its own README (what it does, how to run, Big-O of each
core operation, assumptions) and its own GoogleTest suite — all green.

Next to them, **[DSALab](webapp/)** is an interactive, bilingual
(English / فارسی) web app that follows the course outline (analysis, sorting,
divide and conquer, stacks/queues/lists, trees, search trees, heaps, graphs)
and gives every project an interactive page.

**▶ Live demo:** https://amirrezaaminrad.github.io/data-structures-and-algorithms/

## Build & test

**Requirements:** a C++20 compiler (developed with g++ 14 / MinGW-w64),
CMake ≥ 3.20, Ninja (or any generator), `curl` on the PATH (only for
project 07's one-time map download), and network access at configure time —
GoogleTest, nlohmann/json and `stb_image_write` are fetched
automatically with CMake `FetchContent`.

```bash
cmake -S . -B build -G Ninja
cmake --build build
ctest --test-dir build --output-on-failure      # every project's tests
```

The web app needs Node.js 22.6 or newer:

```bash
cd webapp
npm install
npm run dev          # http://localhost:5190
npm test             # algorithm tests (node:test)
npm run build        # one self-contained dist/index.html
```

On Windows/MinGW make sure the compiler's `bin` directory (the runtime DLLs)
is on `PATH` when you run the executables. Each project's README lists its
executables (benchmarks, CLIs) and what they write into the
project's `results/`, `plots/` and `outputs/` folders.

## The projects

| # | Project | What it demonstrates |
|---|---|---|
| 01 | [Shortest-Path Benchmark Suite](01-shortest-paths/) | Dijkstra, Bellman-Ford, A*, Johnson's on one graph type — runtimes and visit counters benchmarked across 4 graph families and plotted against anchored Big-O curves, including where reality *diverges* from theory (BF's early exit beating heap-based Dijkstra, A* losing to Dijkstra under a loose heuristic, repeated Bellman-Ford beating Johnson's in C++) |
| 02 | [Edit Distance, Four Ways](02-dp-edit-distance/) | One DP problem as naive recursion / memoized / tabulated / space-optimized, with measured time & memory: (3+2√2)^n vs O(mn) vs O(min(m,n)) — a ~550× memory gap between table and two-row versions at n = 3200 |
| 03 | [Algorithm Visualizer](03-algorithm-visualizer/) | Bubble/merge/quick sort + BFS/DFS/Dijkstra: the algorithms run in C++ and record step traces, tested against brute-force oracles; the interactive page is in DSALab (chapters 02 and 08) |
| 04 | [AVL Tree + Rotation Visualizer](04-avl-tree/) | Full AVL insert/delete with the four rotation cases; invariants re-audited every 500 ops across a 20k-op random sequence; height bound 1.44·log₂n verified; figures pinned to the original Python implementation; step-by-step visualizer in DSALab (chapter 06) |
| 05 | [Bloom Filter](05-bloom-filter/) | Space-efficient membership with zero false negatives (own BLAKE2b, verified against reference digests); measured false-positive rate tracks (1−e^(−kn/m))^k across two decades, the k-sweep bottoms out at the theoretical optimum, and memory is 1.2 vs 78.6 bytes/item vs `std::unordered_set<std::string>` |
| 06 | [Union-Find + Kruskal's MST](06-union-find-kruskal/) | Path compression + union by size with the inverse-Ackermann bound made concrete (adversarial chain: depth ≤ 3 vs n−1); Kruskal cross-validated against Prim; incremental-connectivity demo |
| 07 | [Route Planner — A* on a Real Map](07-route-planner/) | Real OpenStreetMap road network (Overpass download via `curl`, bundled offline copy); haversine-heuristic A* vs Dijkstra: identical optimal costs, median 4.8× fewer node expansions; an offline PNG plot of the route, and an interactive map in DSALab |
| 08 | [Autocomplete & Spell-Checker](08-autocomplete-spellcheck/) | Trie prefix search with top-k-by-frequency suggestions + bounded-Levenshtein "did you mean" over the real 10k-word Google frequency list; tested against brute-force references; interactive in DSALab |
| 09 | [Huffman Compressor](09-huffman-compressor/) | Canonical-code Huffman CLI for arbitrary files: byte-for-byte round-trips on empty/single-symbol/random/text inputs, prefix-freedom and Kraft equality verified, 33–40% real savings with automatic stored-mode fallback |
| 10 | [Tower of Hanoi](10-tower-of-hanoi/) | One 2ⁿ−1-move sequence computed three ways — canonical recursion, explicit-stack simulation, and the closed-form binary solution (disk = trailing zeros of the step, direction by parity) — pinned move-for-move against each other, with measured constant-factor gaps; animated in DSALab |

## What ties them together

- **Theory vs measurement, everywhere.** Benchmarks plot empirical runtime
  against Big-O curves anchored at the first data point (01, 02, 06), and
  every README's "results" section explains the divergences: constant
  factors, early exits, cache effects, and heuristics that are admissible
  but loose.
- **Cross-validation instead of trust.** Shortest paths agree with a
  Floyd-Warshall reference; Kruskal with Prim; A* with Dijkstra; the
  visualizers' traces with brute-force oracles; BLAKE2b with Python's
  `hashlib`; the AVL and route-planner figures with the original Python runs.
- **A small shared toolbox.** `common/` holds what several projects need and
  nothing algorithmic: a PNG chart renderer (`plot.cpp`, built on
  `stb_image_write`, so every plot in the repo is produced by C++ code), a
  heap-allocation tracker used for the memory measurements
  (`alloc_tracker.cpp`), a timing helper and a UTF-8 decoder. Each project
  otherwise builds and tests on its own.
- **Algorithms in C++, pages in the browser.** The projects have no servers
  or HTML generators (04's tree can still record JSON step snapshots, which
  its tests use). DSALab (`webapp/`, React + TypeScript) ports the algorithms it
  animates and checks each port with its own tests against independent
  oracles; projects 07 and 08 share their data files with it.

## License

[MIT](LICENSE). The course slides that DSALab follows are not included.
