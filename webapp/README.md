# DSALab: interactive data structures & algorithms

**▶ Live demo:** https://amirrezaaminrad.github.io/data-structures-and-algorithms/

A bilingual (English / فارسی, right-to-left) explorable explanation of the course.
The content follows the course slides of K. Shakibaei (Islamic Azad
University, Tabriz); slide numbers in the code refer to the 233-slide deck
of 29 November 2026. Chapters are grouped by topic, so the order differs in
places: sorting has its own chapter, and AVL trees sit with binary search
trees, while the slides put heaps between the two. Material that is not on
the slides (bubble sort, postfix evaluation, list sentinels, the project
labs) is labelled as such. The shell (layout, language switch, controls) is shared
with ArchLab in the computer-architecture repository.

| # | Chapter | Interactives |
|---|---|---|
| 00 | Overview | one ADT, four representations |
| 01 | Analysis | sequential vs binary search, step counting, the O(n²) proof, O/Ω/Θ/o/ω table, growth chart, hiring problem |
| 02 | Sorting | selection / insertion / bubble / merge / quick with live counters |
| 03 | Divide & conquer | merge-sort recursion tree, master theorem, Strassen (counts and the seven products), large-integer multiplication, Tower of Hanoi (project 10) |
| 04 | Linear structures | array addressing, stack, postfix evaluation, circular queue, doubly linked list |
| 05 | Trees | terminology, array representation, traversals, rebuild from traversals, expression trees, Huffman trees from the slides' weight tables |
| 06 | Search trees | BST, AVL step-through (project 04), red-black property checker |
| 07 | Heaps | max/min heap insert and extract, build-heap, heapsort |
| 08 | Graphs | vocabulary and Kₙ, adjacency matrix/lists, BFS/DFS, grid BFS/DFS/Dijkstra/A* (projects 01, 03), Kruskal + union-find (06) |
| 09 | C++ projects | all ten; live widgets for 02 edit distance, 05 Bloom filter, 07 route map, 08 autocomplete, 09 Huffman |
| 10 | Midterm exams | three timed 90-minute mock midterms on slides 1–209: part A marked automatically, part B self-marked against model answers and a marking scheme |

## Run

Node.js 22.6 or newer (the tests run TypeScript directly with `node --test`).

```bash
npm install
npm run dev          # http://localhost:5190
npm test             # algorithm tests
npm run typecheck
npm run build        # one self-contained dist/index.html
```

## Layout

- `src/lib/`: the algorithms, plain TypeScript with no React. Each one records the
  frames the page replays. `*.test.ts` checks them against independent oracles
  (sets, Prim, brute force, closed forms) and against the same data files the
  C++ projects use.
- `src/components/`: shared UI (`ui.tsx` from ArchLab; `viz.tsx` has the
  frame player, array bars, tree drawer and inputs).
- `src/modules/`: one file per chapter; `widgets/` holds the visualizers
  reused across chapters and the projects page.
- Every user-visible string is written as an `L("English", "فارسی")` pair, so
  a missing translation fails at compile time rather than at runtime.

The route map (07) and the autocomplete word list (08) are imported straight
from those projects' `data/` folders, so there is only one copy of each.
