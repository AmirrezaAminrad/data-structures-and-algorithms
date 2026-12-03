// Tower of Hanoi, computed three ways.
//
// n disks of distinct sizes rest smallest-on-top on a source peg; move the
// whole tower to the target peg, one disk per move, never placing a disk on a
// smaller one. All three variants return the same thing - the full move list
// as (from, to) pairs of peg indices 0/1/2 - but compute it differently:
//
//  1. recursive        textbook divide and conquer: to move k disks src->dst,
//                      move k-1 disks src->aux, advance disk k, move k-1 disks
//                      aux->dst. O(n) call stack.
//  2. iterative_stack  the same recursion with the call stack replaced by an
//                      explicit heap task stack (two phases per frame).
//  3. binary           closed form: at 1-based step i the disk to move is
//                      ctz(i)+1, and it always steps the same way around the
//                      peg cycle.
//
// The move count is exactly 2^n - 1, forced rather than merely achieved:
// disk n can only leave the source once every smaller disk sits on the spare
// peg (>= T(n-1) moves) and the tower must return afterwards (>= T(n-1)
// again), so T(n) >= 2*T(n-1)+1, T(0) = 0; recursive() meets it exactly. The
// forcing argument makes the whole sequence unique, and the closed form is
// that unique sequence read off a step counter: disk d moves at steps
// divisible by 2^(d-1) but not 2^d, i.e. period 2^d - the binary carry
// structure of the counter.
//
// Direction rule: pegs sit on a 3-cycle 0 -> 1 -> 2 -> 0 and disk d always
// steps the same way around it, delta(d) = delta_1 * (-1)^(d-1), with delta_1
// the one-hop step from source toward target if n is odd, the opposite if n is
// even.
//
// Input contract: pegs are the distinct indices 0/1/2. Every variant
// materializes the whole list, which doubles per disk - see kMaxN.
#pragma once
#include <cstdint>
#include <stdexcept>
#include <string>
#include <utility>
#include <vector>

namespace hanoi {

using Move = std::pair<int, int>;  // (from peg, to peg)
using Moves = std::vector<Move>;

// At kMaxN = 20 the list holds 2^20 - 1 = 1,048,575 pairs (8 MiB). Past that
// the allocation threatens RAM rather than patience, so refuse loudly.
inline constexpr int kMaxN = 20;

inline void validate(int n, int source, int target, int spare) {
  if (n < 0) throw std::invalid_argument("n must be >= 0 (got " + std::to_string(n) + ")");
  if (n > kMaxN)
    throw std::invalid_argument("materializing all 2^" + std::to_string(n) + " - 1 moves is capped at kMaxN = " +
                                std::to_string(kMaxN) + " (got " + std::to_string(n) +
                                ") - the move list doubles with every disk. Stream the steps instead of collecting them.");
  auto ok = [](int p) { return p >= 0 && p <= 2; };
  if (!ok(source) || !ok(target) || !ok(spare))
    throw std::invalid_argument("pegs must be the distinct indices 0/1/2 (got " + std::to_string(source) +
                                ", " + std::to_string(target) + ", " + std::to_string(spare) + ")");
  if (source == target || source == spare || target == spare)
    throw std::invalid_argument("pegs must be distinct (got " + std::to_string(source) + ", " +
                                std::to_string(target) + ", " + std::to_string(spare) + ")");
}

// Textbook recursion. Theta(2^n) moves; O(n) call stack, one frame per disk.
inline Moves recursive(int n, int source = 0, int target = 2, int spare = 1) {
  validate(n, source, target, spare);
  Moves moves;
  auto solve = [&](auto&& self, int k, int src, int dst, int aux) -> void {
    if (k == 0) return;
    self(self, k - 1, src, aux, dst);
    moves.push_back({src, dst});
    self(self, k - 1, aux, dst, src);
  };
  solve(solve, n, source, target, spare);
  return moves;
}

// The recursion with the call stack made explicit: same moves, same order; the
// task stack lives on the heap and peaks at ~2n frames.
inline Moves iterative_stack(int n, int source = 0, int target = 2, int spare = 1) {
  validate(n, source, target, spare);
  struct Frame { int k, src, dst, aux, phase; };  // phase 0 = expand, 1 = emit disk k's move
  Moves moves;
  std::vector<Frame> stack = {{n, source, target, spare, 0}};
  while (!stack.empty()) {
    const Frame f = stack.back();
    stack.pop_back();
    if (f.k == 0) continue;
    if (f.phase == 0) {  // pushed so the left subtree pops before the emit, then the right
      stack.push_back({f.k - 1, f.aux, f.dst, f.src, 0});  // right subtree
      stack.push_back({f.k, f.src, f.dst, f.aux, 1});      // emit disk k's move
      stack.push_back({f.k - 1, f.src, f.aux, f.dst, 0});  // left subtree
    } else {
      moves.push_back({f.src, f.dst});
    }
  }
  return moves;
}

// Closed form: step i = 1 .. 2^n - 1 moves disk ctz(i)+1 one hop around the
// peg cycle. O(n) peg-of-disk table, O(1) other state. `spare` is unused.
inline Moves binary(int n, int source = 0, int target = 2, int spare = 1) {
  validate(n, source, target, spare);
  Moves moves;
  std::vector<int> peg_of(n + 1, source);  // slot 0 unused
  const int toward = ((target - source + 3) % 3 == 1) ? 1 : -1;
  const int delta1 = (n % 2) ? toward : -toward;
  for (std::uint64_t i = 1; i < (std::uint64_t(1) << n); ++i) {
    const int d = __builtin_ctzll(i) + 1;
    const int delta = (d % 2) ? delta1 : -delta1;
    const int from = peg_of[d];
    const int to = ((from + delta) % 3 + 3) % 3;
    moves.push_back({from, to});
    peg_of[d] = to;
  }
  return moves;
}

using Solver = Moves (*)(int, int, int, int);
struct NamedSolver { const char* name; Solver fn; };
inline constexpr NamedSolver kAll[] = {{"recursive", recursive}, {"iterative_stack", iterative_stack},
                                       {"binary", binary}};

}  // namespace hanoi
