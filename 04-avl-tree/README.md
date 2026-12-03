# 04 · Self-Balancing Tree (AVL) with Rotation Visualizer

A complete AVL tree (insert **and** delete) in C++20 (header-only `AVLTree<K>`), with
optional step-event recording: the search path, the moment a balance factor breaks, and
the rotation that repairs it. The step-by-step visualizer lives in the course webapp
([`webapp/`](../webapp/), chapter 06 *Search Trees*), which ports this tree to TypeScript.

## Why AVL (and not Red-Black)?

- **The invariant is testable in one line.** "For every node,
  |height(left) − height(right)| ≤ 1" — `check_invariants()` verifies it, the
  stored heights, and the BST order in a single walk, after *every* batch of
  operations in the test suite. Red-Black's color invariants (no two reds in
  a row, equal black-height everywhere) are much subtler to state, test, and
  explain.
- **Rotations are self-contained.** Each rebalance is one of four named cases
  (LL/RR/LR/RL) that map directly onto what the visualizer draws.
- Red-Black does fewer rotations on write-heavy workloads — a real advantage,
  but one that matters for performance-critical library code, not for a
  portfolio whose point is explainability. (Python's `sortedcontainers`, C++
  `std::map` and Java `TreeMap` use Red-Black for exactly that reason.)

## Why rotations preserve both invariants

A rotation relinks three subtrees without touching their contents. For the
right rotation `y → x` (left rotation is the mirror image):

```
      y                 x
    /   \             /   \
   x     C    ==>    A     y
  / \                     / \
 A     B                 B   C
```

- **BST property:** the in-order sequence of both trees is `A, x, B, y, C`.
  A rotation is an in-order-preserving relinking — every element keeps
  exactly the elements it must be greater/smaller than, so the tree is still
  a valid BST by construction.
- **Balance invariant:** heights are recomputed bottom-up (`y` first, since
  it ends up lower, then `x`). The LL case gives `x` a perfect split
  (heights h+1 | h+1); the LR case first straightens the inside grandchild,
  which reduces the case to LL. Deletion may need rotations on the way back
  to the root — each restores its node's |bf| ≤ 1, so the root ends balanced.

**Height bound:** a minimum-size AVL tree of height h satisfies
N(h) = N(h−1) + N(h−2) + 1 (one child h−1, the other h−2 — the balance
condition's extreme), hence N(h) ≥ F(h+2) − 1 (Fibonacci). Inverting gives
h ≤ 1.4404·log₂(n+2) − 0.328: logarithmic height, therefore O(log n)
operations. The tests verify `height ≤ ⌈1.44·log₂(n+2)⌉` empirically.

## Files

| File | Purpose |
|---|---|
| `src/avl.hpp` | `avl::AVLTree<K>`: insert, erase (two-child case via in-order successor), contains, invariant checker, rotation counter, optional step-event recording |
| `tests/test_avl.cpp` | GoogleTest suite, incl. figures pinned against the original Python implementation |

## How to run

```bash
cmake -S .. -B ../build -G Ninja && cmake --build ../build
ctest --test-dir ../build -R "Basics|RotationCases|BalanceUnderLoad|Reference|Events"
cd ../webapp && npm install && npm run dev                  # the visualizer (chapter 06)
```

The webapp's visualizer ships scenarios for the four rotation-triggering sequences
`3·2·1` (LL → single right), `1·2·3` (RR → single left), `3·1·2` (LR → double),
`1·3·2` (RL → double), the **Demo 1–8** sequential-insert build, a two-child
delete, and a **delete cascade** from a perfect 15-node tree where rotations
propagate toward the root, plus a custom box for any `+k`/`-k` sequence. Its
TypeScript tree is checked against the same invariants as `check_invariants()`
(BST order, stored heights, |balance| ≤ 1) over thousands of random operations.

## Complexity of each core operation

| Operation | Time | Space | Notes |
|---|---|---|---|
| search | O(log n) | O(1) | h ≤ 1.44·log₂(n+2) |
| insert | O(log n) | O(log n) recursion stack | ≤ 2 rotations (counted) |
| delete | O(log n) | O(log n) recursion stack | up to O(log n) rotations (cascade) |
| inorder traversal | O(n) | O(n) explicit stack | |
| `check_invariants` | O(n) | O(n) | test-only audit |

## What the tests verify

- **Invariants after load**: a 20,000-operation random insert/delete sequence
  (seeded) is fully audited — BST order, stored heights, |bf| ≤ 1, sorted
  duplicate-free inorder — every 500 operations, and the final tree meets the
  1.44·log₂ height bound.
- **Worst-case input**: sequential 1..2048 inserts (a plain BST's degenerate
  chain of height 2048) produce an AVL of height ≤ 16; a deliberate contrast
  with an unbalanced BST built the same way (height 256 for n=256).
- **All four rotation cases** produce the exact expected shapes; the
  rotation counter confirms 1 single / 2 single rotations respectively.
- **Deletion**: two-child deletes use the in-order successor; deleting can
  trigger rotations (verified structurally).
- **Reference equivalence**: a deterministic 2,000-operation sequence (LCG,
  with duplicates and missing deletes) yields exactly the in-order hash,
  rotation count (481), height (9) and size (196) that the original Python
  implementation produced, as does the sequential 0..2047 build (height 12,
  2,036 rotations).
- **Visualizer events**: rotation and successor-swap steps are recorded with
  the exact snapshots the page replays.

## Assumptions

- **Duplicates are no-ops** (insert of an existing key changes nothing) and
  **deleting a missing key is a no-op** — both documented and tested. A count
  field would turn this into a multiset; out of scope.
- Keys are any type with `operator<` and `operator<<` (ints in the tests).
