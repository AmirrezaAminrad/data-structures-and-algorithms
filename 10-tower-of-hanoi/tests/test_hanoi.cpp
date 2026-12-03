// Correctness tests for the three Tower of Hanoi implementations.
#include <gtest/gtest.h>

#include <map>

#include "hanoi.hpp"

using namespace hanoi;

namespace {

// All six ordered (source, target) pairs; the third peg is 3 - s - t.
const std::pair<int, int> kPegPairs[] = {{0, 2}, {2, 0}, {0, 1}, {1, 0}, {1, 2}, {2, 1}};

struct Replay {
  std::vector<int> moved;             // disks in move order
  std::vector<int> pegs[3];           // final stacks, bottom first
  bool legal = true;
  std::string error;
};

// Replay `moves` on a fresh tower, checking each move is legal (the moved disk
// is the top of its source peg and lands on an empty peg or a larger disk).
Replay replay(int n, const Moves& moves, int source) {
  Replay r;
  for (int d = n; d >= 1; --d) r.pegs[source].push_back(d);
  int i = 0;
  for (auto [from, to] : moves) {
    ++i;
    if (r.pegs[from].empty()) { r.legal = false; r.error = "move " + std::to_string(i) + ": peg empty"; return r; }
    const int disk = r.pegs[from].back();
    if (!r.pegs[to].empty() && r.pegs[to].back() < disk) {
      r.legal = false;
      r.error = "move " + std::to_string(i) + ": disk onto smaller disk";
      return r;
    }
    r.pegs[from].pop_back();
    r.pegs[to].push_back(disk);
    r.moved.push_back(disk);
  }
  return r;
}

class PerSolver : public ::testing::TestWithParam<NamedSolver> {};
std::string solver_name(const ::testing::TestParamInfo<NamedSolver>& i) { return i.param.name; }

}  // namespace

INSTANTIATE_TEST_SUITE_P(All, PerSolver, ::testing::ValuesIn(kAll), solver_name);

TEST_P(PerSolver, SingleDisk) { EXPECT_EQ(GetParam().fn(1, 0, 2, 1), (Moves{{0, 2}})); }

TEST_P(PerSolver, TwoDisksExact) {
  EXPECT_EQ(GetParam().fn(2, 0, 2, 1), (Moves{{0, 1}, {0, 2}, {1, 2}}));
}

TEST_P(PerSolver, ThreeDisksExact) {
  EXPECT_EQ(GetParam().fn(3, 0, 2, 1), (Moves{{0, 2}, {0, 1}, {2, 1},  // 2-tower aside
                                              {0, 2},                  // disk 3 home
                                              {1, 0}, {1, 2}, {0, 2}}));
}

TEST_P(PerSolver, EmptyTower) { EXPECT_TRUE(GetParam().fn(0, 0, 2, 1).empty()); }

TEST_P(PerSolver, MoveCountIs2PowNMinus1) {
  for (int n = 0; n < 16; ++n) EXPECT_EQ(GetParam().fn(n, 0, 2, 1).size(), (std::size_t(1) << n) - 1);
}

TEST_P(PerSolver, AgreesWithRecursive) {
  // recursive is the oracle; the others must reproduce the unique optimal
  // sequence move-for-move, for any source/target pairing.
  for (int n = 0; n < 13; ++n)
    for (auto [s, t] : kPegPairs)
      EXPECT_EQ(GetParam().fn(n, s, t, 3 - s - t), recursive(n, s, t, 3 - s - t)) << n << " " << s << " " << t;
}

TEST_P(PerSolver, ReplayIsLegalAndSolves) {
  for (int n = 0; n < 11; ++n)
    for (auto [s, t] : kPegPairs) {
      Replay r = replay(n, GetParam().fn(n, s, t, 3 - s - t), s);
      ASSERT_TRUE(r.legal) << r.error << " (n=" << n << ", " << s << "->" << t << ")";
      std::vector<int> want;
      for (int d = n; d >= 1; --d) want.push_back(d);
      EXPECT_EQ(r.pegs[t], want) << n << " " << s << " " << t;
      for (int p = 0; p < 3; ++p) {
        if (p != t) {
          EXPECT_TRUE(r.pegs[p].empty());
        }
      }
    }
}

TEST_P(PerSolver, EachDiskMovesAPowerOfTwoTimes) {
  for (int n = 1; n < 11; ++n) {
    Replay r = replay(n, GetParam().fn(n, 0, 2, 1), 0);
    std::map<int, int> counts;
    for (int d : r.moved) ++counts[d];
    for (int d = 1; d <= n; ++d) EXPECT_EQ(counts[d], 1 << (n - d)) << n << " " << d;
  }
}

TEST_P(PerSolver, SmallestDiskMovesEveryOtherMove) {
  // Disk 1 moves at odd 1-based steps only.
  for (int n : {3, 5, 7}) {
    Replay r = replay(n, GetParam().fn(n, 0, 2, 1), 0);
    for (std::size_t i = 0; i < r.moved.size(); ++i) EXPECT_EQ(r.moved[i] == 1, i % 2 == 0) << n << " " << i;
  }
}

TEST_P(PerSolver, RefusesOverCap) {
  try {
    GetParam().fn(kMaxN + 1, 0, 2, 1);
    FAIL() << "expected exception";
  } catch (const std::invalid_argument& e) {
    EXPECT_NE(std::string(e.what()).find("capped"), std::string::npos);
  }
}

TEST_P(PerSolver, RefusesBadPegs) {
  auto message = [&](int s, int t, int p) {
    try { GetParam().fn(3, s, t, p); } catch (const std::invalid_argument& e) { return std::string(e.what()); }
    return std::string("<no exception>");
  };
  EXPECT_NE(message(0, 1, 1).find("distinct"), std::string::npos);  // spare == target
  EXPECT_NE(message(0, 5, 1).find("0/1/2"), std::string::npos);     // out of range
}

TEST_P(PerSolver, RefusesNegativeN) {
  try {
    GetParam().fn(-1, 0, 2, 1);
    FAIL() << "expected exception";
  } catch (const std::invalid_argument& e) {
    EXPECT_NE(std::string(e.what()).find(">= 0"), std::string::npos);
  }
}

TEST_P(PerSolver, AgreementAtCap) {
  // kMaxN exists because the output list is the memory problem: run right up
  // against it and require identical output.
  Moves moves = GetParam().fn(kMaxN, 0, 2, 1);
  EXPECT_EQ(moves.size(), (std::size_t(1) << kMaxN) - 1);
  if (std::string(GetParam().name) != "recursive") {
    EXPECT_EQ(moves, recursive(kMaxN));
  }
}
