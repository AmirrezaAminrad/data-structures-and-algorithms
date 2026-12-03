# 02 · One DP Problem, Four Ways — Edit Distance

Levenshtein edit distance implemented with the *same recurrence* under four
evaluation strategies, plus a harness that times them and measures their
memory at increasing input sizes. The point is to see — with numbers — why
evaluation strategy dominates everything else in dynamic programming.

## Implementations (`src/edit_distance.hpp`)

| Implementation | Strategy | Time | Auxiliary space |
|---|---|---|---|
| `naive` | plain recursion, no cache | Θ(D(m,n)) ≈ (3+2√2)^n for m≈n | O(m+n) stack |
| `memoized` | same recursion + `unordered_map` cache | O(m·n) | O(m·n) cache + O(m+n) stack |
| `tabulated` | bottom-up, full (m+1)×(n+1) table | O(m·n) | O(m·n) |
| `optimized` | bottom-up, two rows only | O(m·n) | **O(min(m,n))** |

The recurrence itself and why the "free diagonal on match" pruning is exact
(exchange argument) are documented in the header comment.

## How to run

```bash
cmake -S .. -B ../build -G Ninja && cmake --build ../build
ctest --test-dir ../build -R "PerImpl|Guards"    # cross-impl agreement, known values, metric properties
../build/02-dp-edit-distance/ed_compare          # ~15 s; writes results/ and plots/
```

## The naive cutoff

`naive()` **refuses** inputs longer than `kNaiveMaxLen = 12` characters with
a `std::invalid_argument`. Why 12: the uncached recursion enumerates every
path through the DP grid using steps (−1,−1), (−1,0), (0,−1) — that count is
the Delannoy number D(m,n), and D(n,n) grows like (3+2√2)^n ≈ **5.83^n** (not
the commonly quoted 3^n). D(11,11) = 44 079 873 calls; n=12 is ~260 million
calls (0.46 s in C++, where the original CPython version needed 3.7 s already at
n=11); n=13 would be ~1.5 billion and n=15 hours. The cap turns a hang into a
loud error. Strings are UTF-8 and lengths/distances count Unicode code points.

## Results

Strings are seeded random lowercase (≈1/26 match rate, near worst-case
branching). Best-of-N wall time; peak extra heap memory via a replacement
global `operator new` (`common/alloc_tracker.cpp`). Memory of `naive` is ~0
(stack only).

| n | naive | memoized | tabulated | optimized | memo mem | tab mem | opt mem |
|---|---|---|---|---|---|---|---|
| 4 | 0.001 ms | — | — | — | — | — | — |
| 6 | 0.024 ms | — | — | — | — | — | — |
| 8 | 0.457 ms | — | — | — | — | — | — |
| 10 | 10.638 ms | — | — | — | — | — | — |
| 11 | 58.475 ms | — | — | — | — | — | — |
| 12 | 458.715 ms | — | — | — | — | — | — |
| 50 | — | 0.207 ms | 0.006 ms | 0.003 ms | 114 KiB | 12 KiB | 1 KiB |
| 100 | — | 0.725 ms | 0.022 ms | 0.012 ms | 311 KiB | 44 KiB | 2 KiB |
| 200 | — | 2.685 ms | 0.059 ms | 0.047 ms | 1213 KiB | 166 KiB | 5 KiB |
| 400 | — | 11.624 ms | 0.225 ms | 0.186 ms | 4981 KiB | 645 KiB | 9 KiB |
| 800 | — | 67.015 ms | 1.161 ms | 0.763 ms | 20006 KiB | 2540 KiB | 18 KiB |
| 1600 | — | 346.875 ms | 8.062 ms | 3.126 ms | 80455 KiB | 10080 KiB | 37 KiB |
| 3200 | — | — | 34.123 ms | 12.838 ms | — | 40161 KiB | 73 KiB |

`memoized` stops at n=1600: its hash-map cache stores ~m·n entries (80 MB
there); that cap *is* the finding, not an omission.

![scaling](plots/edit_distance_scaling.png)
![memory](plots/edit_distance_memory.png)

## What the numbers say

1. **Exponential vs quadratic is not close.** Naive needs 459 ms for two
   12-char strings; `tabulated` takes 34 ms for two 3200-char strings
   (~70 000× more cells). The measured naive growth per extra character is
   5.5× (10→11) and 7.8× (11→12), straddling the Delannoy constant
   3+2√2 ≈ 5.83 — smaller sizes sit below it (boundary effects, timer noise).
2. **Memoized is 40–100× slower than tabulated at the same asymptotics.**
   Same O(m·n) on paper; in practice a hash-map node (allocation, hashing,
   pointer chase) costs far more than an int cell in a contiguous row, and
   recursion adds a call per subproblem. Memoized also pays 80 MB vs 10 MB
   at n=1600.
3. **The two-row optimization is a ~1000× memory win and a 2–3× time win.**
   Peak memory stays at 37 KiB at n=1600 where the full table needs 10 MB —
   the O(min(m,n)) vs O(m·n) prediction — and since the two rows stay hot in
   cache it also runs 2.6× faster (3.1 vs 8.1 ms). (In CPython the two ran at
   the same speed because interpreter overhead hid the cache effect.)
4. **Memory is `4·m·n` bytes plus row overhead.** The tabulated curve is
   cleanly quadratic: 645 KiB → 2540 KiB → 10 080 KiB → 40 161 KiB as n doubles
   (≈4×), because C++ `int` cells are unboxed — unlike CPython, where every
   cell past 256 became a separately boxed 28-byte int.

## Assumptions

- Unit edit costs (insert/delete/substitute all cost 1); classic Levenshtein,
  no transpositions (that would be Damerau-Levenshtein).
- The naive cap applies to both strings (max of the two lengths, in code
  points); the other three are uncapped but benchmarked at the sizes above.
- `memoized` recurses m+n frames deep on the first uncached descent; the
  C++ frames are small, so thousands of characters fit in the default stack,
  but very long inputs should use `tabulated`/`optimized`.
