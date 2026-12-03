# 10 · Tower of Hanoi — One Sequence, Three Strategies

The classic puzzle solved three ways: textbook recursion, the same recursion
with the call stack made explicit, and a closed form that never looks at the
disks at all. All three emit the identical optimal move sequence, so the
tests pin them move-for-move against each other and the harness measures the
only thing left that can differ — the constant factor per emitted move.

## Implementations (`src/hanoi.hpp`)

| Implementation | Strategy | Time | Auxiliary space |
|---|---|---|---|
| `recursive` | divide and conquer: move n−1 aside, advance disk n, move n−1 back | Θ(2ⁿ) | O(n) call stack |
| `iterative_stack` | same recursion, frames on an explicit heap task stack | Θ(2ⁿ) | O(n) task stack |
| `binary` | step counter i: move disk ctz(i)+1 one hop around the peg cycle | Θ(2ⁿ) | O(n) peg table + O(1) state |

All return the full move list as `std::pair<int,int>` `(from, to)` moves over pegs `0/1/2`;
`spare` is the third peg (accepted by `binary` only for signature symmetry).

## How to run

```bash
cmake -S .. -B ../build -G Ninja && cmake --build ../build
ctest --test-dir ../build -R "PerSolver"          # 39 tests: cross-strategy agreement, legality replay, guards
../build/10-tower-of-hanoi/hanoi_compare          # seconds; writes results/ and plots/
```

To watch any strategy solve towers of 1–10 disks (play/pause/step/speed), open
chapter 03 *Divide & Conquer* of the course webapp ([`webapp/`](../webapp/)); it ports the three
solvers to TypeScript and its tests pin them move for move, like the C++ suite.

## The math

**The count is forced, not merely achieved.** Disk n can only leave the
source once every smaller disk sits on the spare peg — at least T(n−1)
moves — and must be rejoined afterwards — at least T(n−1) again. So
T(n) ≥ 2·T(n−1) + 1 with T(0) = 0, i.e. T(n) ≥ 2ⁿ − 1; `recursive` hits the
bound exactly. The forcing argument also makes the *sequence* unique, which
is what licenses "all variants agree move-for-move" as a correctness test.

**The closed form reads the unique sequence off a step counter.** Disk d is
moved at steps divisible by 2^(d−1) but not by 2^d (one move, then two
transfers of the (d−1)-tower around it), so disk d's schedule has period
2^d — exactly the binary carry structure of the counter: at 1-based step i,
the disk to move is ctz(i) + 1.

**Direction is pure parity.** Pegs sit on a 3-cycle 0 → 1 → 2 → 0 and disk d
always steps the same way around it: δ(d) = δ₁·(−1)^(d−1), where δ₁ is the
one-hop step from source toward target for odd n, the opposite for even n.
Equivalently: the smallest disk orbits toward the target for odd n, away
from it for even n — and still lands there, after 2^(n−1) moves of its own.

## Results

Best-of-N wall time; peak extra heap memory counted by a replacement global
`operator new` (`common/alloc_tracker.cpp`) in the same pass. Fixed setup:
n disks, source 0, spare 1, target 2. Every strategy emits exactly 2ⁿ − 1
moves, so the growth factor per 2-disk step should be 4.0.

| n | recursive | iterative_stack | binary | recursive mem | iterative_stack mem | binary mem |
|---|---|---|---|---|---|---|
| 10 | 0.003 ms | 0.007 ms | 0.003 ms | 12 KiB | 13 KiB | 12 KiB |
| 12 | 0.033 ms | 0.051 ms | 0.019 ms | 48 KiB | 49 KiB | 48 KiB |
| 14 | 0.122 ms | 0.188 ms | 0.111 ms | 192 KiB | 193 KiB | 192 KiB |
| 16 | 0.532 ms | 0.905 ms | 0.468 ms | 768 KiB | 769 KiB | 768 KiB |
| 18 | 1.883 ms | 3.317 ms | 1.609 ms | 3072 KiB | 3073 KiB | 3072 KiB |
| 20 | 6.701 ms | 10.226 ms | 6.077 ms | 12288 KiB | 12289 KiB | 12288 KiB |

Measured growth factors between consecutive sizes settle at 3.1–4.8 for n ≥ 14
(the smallest sizes are dominated by timer resolution and cache warm-up),
straddling the 2ⁿ prediction of 4.0 per 2-disk step — all three are Θ(2ⁿ) and
the difference between them is a constant factor.

![scaling](plots/hanoi_scaling.png)
![memory](plots/hanoi_memory.png)

## What the numbers say

1. **The explicit stack is the slow one, not the fast one.** `iterative_stack`
   needs ~1.5–1.8× the time of the real recursion at larger sizes (3.3 vs
   1.9 ms at n = 18). It pushes and pops about two frames per emitted move
   (every recursion node) through a heap `std::vector`, which costs more than
   the hardware call stack that `recursive` uses. Making the stack explicit
   buys freedom from the call-stack *limit*, not speed: the exponential is the
   algorithm, not a language artifact.
2. **The closed form edges out plain recursion in C++.** `binary` is ~5–15%
   faster than `recursive` at n ≥ 16 (1.6 vs 1.9 ms at n = 18): a trailing-zero
   count, a table lookup and a mod-3 step are slightly cheaper than a call
   frame per move. (In CPython the two tied within noise.) What `binary`
   really buys is O(1) control state and the ability to answer "what happens
   at step i?" without computing steps 1..i−1.
3. **Memory is a tie by construction.** All three materialize the same
   2ⁿ − 1-pair list (8 bytes per move; the 12 MiB peak at n = 20 is the 8 MiB
   list plus the transient copy while `std::vector` regrows). The strategies
   differ by a kilobyte of working state — memory characterizes the *output*,
   and only time characterizes the *strategy*.

## Assumptions

- Pegs are the distinct indices 0/1/2; moves are `(from, to)` pairs; `spare`
  defaults to the third peg and is ignored by `binary`.
- Every variant materializes the whole move list — that list *is* the answer,
  and it doubles per disk. `kMaxN = 20` caps it (~10⁶ pairs, 8 MiB); past
  the cap a `std::invalid_argument` turns an allocation death into a loud error. A
  generator-based variant would lift the cap for single-pass use, but
  cross-strategy move-for-move comparison needs the lists anyway.
- The webapp's visualizer caps at 10 disks (1023 moves) for watchable playback.
