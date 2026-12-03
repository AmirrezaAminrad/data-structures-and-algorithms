# 05 · Bloom Filter

A space-efficient probabilistic membership structure (`src/bloom_filter.hpp`),
with experiments (`apps/experiments.cpp`) that measure the exact property that
makes it interesting — the false-positive rate — against the textbook
formula, plus a memory comparison against `std::unordered_set<std::string>`.

## What it does

`add(x)` sets k bits derived from x; `x in bf` reports *possibly present*
(all k bits happen to be set) or *definitely absent* (some bit is clear).
Consequences, both tested:

- **zero false negatives** — anything added is *always* found;
- **tunable false positives** — the FP rate is a design parameter;
- **no deletion** (bits are shared) and **no item storage** (that's the point).

## The complexity derivation (README-worthy version)

One insert sets k of m bits. For n items, a specific bit survives unset with
probability (1 − 1/m)^(kn) ≈ e^(−kn/m) (exponential limit). A probe of an
unseen item is a false positive iff all k of its bits were set by the n
inserts, which are (near-)independent events:

    p(n) ≈ (1 − e^(−kn/m))^k

Minimising over k (d/dk = 0) gives **k\* = (m/n)·ln 2**, and substituting
back, the bit budget for a target rate p:

    m = −n·ln p / (ln 2)²  ≈  1.44·n·log₂(1/p)

so 1% costs ~9.6 bits/item ≈ **1.2 bytes/item**, regardless of item size.
Operations: add and query are **O(k) = O(1)** time (k ≈ 7 for p = 1%),
O(m/8) bytes total space.

Instead of k hash functions, one blake2b-128 digest (implemented in the header, verified against reference digests) is split into h₁ and h₂ and
probes go to (h₁ + i·h₂) mod m (Kirsch–Mitzenmacher double hashing, odd
stride) — k probes for the price of one hash.

## How to run

```bash
cmake -S .. -B ../build -G Ninja && cmake --build ../build
ctest --test-dir ../build -R "Blake2b|NoFalse|FalsePos|Sizing|Cardinality"   # 13 tests
../build/05-bloom-filter/bloom_experiments    # writes results/ and plots/
```

## Results — theory vs measurement

![FP curve](plots/bloom_fp_curve.png)
![k sweep](plots/bloom_k_sweep.png)

**Experiment 1 — FP rate vs bits per element** (n = 5 000, optimal k, 20 000
disjoint probes, seeded):

| bits/elem | k | measured | theory |
|---|---|---|---|
| 2 | 1 | 0.3926 | 0.3935 |
| 4 | 3 | 0.1417 | 0.1469 |
| 6 | 4 | 0.0563 | 0.0561 |
| 8 | 6 | 0.0225 | 0.0216 |
| 10 | 7 | 0.0086 | 0.0082 |
| 12 | 8 | 0.0034 | 0.0031 |
| 16 | 11 | 0.0003 | 0.0005 |
| 20 | 14 | 0.0000 | 0.0001 |

Measured rates track the curve within sampling noise (±0.0006 at 20k probes)
across two decades of probability — the double-hashing construction behaves
exactly like k independent hashes for FP purposes.

**Experiment 2 — FP rate vs k at m/n = 10.** The curve is U-shaped and
bottoms out around k = 7–8 — the theoretical optimum is (m/n)·ln2 ≈ 6.93
(the curve is nearly flat there, so sampling noise decides the exact argmin):
0.0946 at k=1 → 0.0080 at k=7 → 0.0120 at k=10. Extra hashes saturate more
bits and *raise* the rate; the optimum is a real, measurable effect.

**Experiment 3 — memory for the same 50 000-item membership workload**
(peak heap allocation counted by a replacement global `operator new`,
including the strings themselves):

| structure | peak memory | bytes/item |
|---|---|---|
| Bloom filter (p = 1%) | 0.06 MiB | **1.2** |
| `std::unordered_set<std::string>` | 3.75 MiB | 78.6 |

**≈ 60× less memory** — and the gap *grows* with item size, since the filter
never stores items at all.

## The approximation in the derivation, honestly

The textbook formula uses two approximations that the experiments let us see
through: (1) (1−1/m)^(kn) ≈ e^(−kn/m) — exact in the limit m→∞, negligible
for m ≥ a few thousand bits; (2) independence of bit outcomes — inserts are
not literally independent, which is why measured rates wobble ±10–20%
relative around theory at any single point while still tracing the curve.
The one place independence *does* break visibly is the union: OR-ing two
same-sized filters keeps zero false negatives but their false positives add
correlatedly, so the union's FP rate is worse than either at half fill —
documented at `union_with()`.

## Assumptions

- Items are byte strings (`std::string_view`, embedded NULs allowed); callers
  serialize other types themselves — no adversarial inputs (blake2b is not keyed here).
- `size_estimate()` is the standard *estimate* −(m/k)·ln(fraction clear), accurate to
  a few percent below ~80% fill (tested ±20%); it degrades on saturated
  filters, where the code falls back to the add count.
- `expected_items` is a design hint: inserting *more* than planned raises the
  FP rate smoothly ( Experiment 1's x-axis is exactly this effect).
