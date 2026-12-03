// Tests for the visualizer's algorithm traces: the sorting frames and the
// pathfinding events. (The browser front end lives in webapp/ and has its own tests.)
#include <gtest/gtest.h>

#include <algorithm>
#include <random>
#include <set>

#include "algorithms.hpp"

using namespace viz;

namespace {

std::vector<int> sorted_copy(std::vector<int> a) {
  std::sort(a.begin(), a.end());
  return a;
}

// Deterministic generator shared by the random tests.
struct Lcg {
  std::uint64_t s;
  double next() {
    s = (s * 1103515245ULL + 12345ULL) % 2147483648ULL;
    return double(s) / 2147483648.0;
  }
};

using SortFn = SortTrace (*)(std::vector<int>);
struct NamedSort { const char* name; SortFn fn; };
const NamedSort kSorts[] = {{"bubble", bubble_sort_trace}, {"merge", merge_sort_trace}, {"quick", quick_sort_trace}};

// '.' free, '#' wall, 'm' mud, 'S' start, 'T' target
Grid make_grid(std::vector<std::string> rows) {
  Grid g;
  g.rows = int(rows.size());
  g.cols = int(rows[0].size());
  g.cells.assign(std::size_t(g.rows) * g.cols, kFree);
  g.start = g.target = -1;
  for (int r = 0; r < g.rows; ++r)
    for (int c = 0; c < g.cols; ++c) {
      const char ch = rows[r][c];
      const int idx = r * g.cols + c;
      if (ch == '#') g.cells[idx] = kWall;
      else if (ch == 'm') g.cells[idx] = kMud;
      else if (ch == 'S') g.start = idx;
      else if (ch == 'T') g.target = idx;
    }
  return g;
}

const GridEvent& done_event(const GridTrace& t) {
  EXPECT_FALSE(t.empty());
  EXPECT_EQ(t.back().type, GridEvent::kDone);
  return t.back();
}

// Validates adjacency / no-wall / endpoints and returns the entry cost.
double check_path(const Grid& g, const std::vector<int>& path) {
  EXPECT_FALSE(path.empty());
  EXPECT_EQ(path.front(), g.start);
  EXPECT_EQ(path.back(), g.target);
  double cost = 0;
  for (std::size_t k = 0; k + 1 < path.size(); ++k) {
    const auto nb = grid_neighbors(path[k], g.cols, g.rows);
    EXPECT_NE(std::find(nb.begin(), nb.end(), path[k + 1]), nb.end()) << "step not adjacent";
    EXPECT_NE(g.cells[path[k + 1]], kWall) << "path walks into a wall";
    cost += cost_of(g.cells[path[k + 1]]);
  }
  return cost;
}

}  // namespace

// ------------------------------------------------------------------ sorting
TEST(Sorting, AllAlgorithmsAgreeAndStayConsistent) {
  std::vector<std::vector<int>> cases = {{}, {1}, {2, 1}, {3, 1, 2}, {5, 4, 3, 2, 1}, {2, 2, 2, 2},
                                         {1, 2, 3, 4, 5}, {7, 7, 1, 3, 3, 9, 0, -4, 12, 8}};
  Lcg rng{12345};
  for (int i = 0; i < 50; ++i) {
    std::vector<int> a(2 + int(rng.next() * 48));
    for (int& v : a) v = int(rng.next() * 100) - 50;
    cases.push_back(a);
  }
  for (const auto& [name, fn] : kSorts)
    for (const auto& input : cases) {
      const SortTrace frames = fn(input);
      ASSERT_GE(frames.size(), 2u) << name;
      EXPECT_EQ(frames.back().arr, sorted_copy(input)) << name << ": final frame not sorted";
      const std::set<int> pool(input.begin(), input.end());
      long flagged = -1;
      for (const SortFrame& f : frames) {
        ASSERT_EQ(f.arr.size(), input.size()) << name << ": frame length changed";
        // Bubble and quicksort only swap in place, so EVERY frame is a
        // permutation of the input. Merge sort's write-back phase transiently
        // duplicates values, so there we only require values from the input's
        // value set - the final frame carries the exactness guarantee.
        if (std::string(name) != "merge") {
          EXPECT_EQ(sorted_copy(f.arr), sorted_copy(input)) << name << ": frame mutated the multiset";
        } else {
          for (int v : f.arr) EXPECT_TRUE(pool.count(v)) << name << ": alien value " << v;
        }
        const long count = std::count(f.sorted.begin(), f.sorted.end(), 1);
        EXPECT_GE(count, flagged) << name << ": sorted flags shrank";  // flags only ever grow
        flagged = count;
      }
    }
}

TEST(Sorting, FlagsAreTruthful) {
  // Midway, any element flagged sorted must already equal its final value.
  const std::vector<int> input = {9, 3, 7, 1, 8, 2, 6, 4, 5, 0};
  const auto final_arr = sorted_copy(input);
  for (const auto& [name, fn] : kSorts)
    for (const SortFrame& f : fn(input))
      for (std::size_t i = 0; i < f.sorted.size(); ++i)
        if (f.sorted[i]) {
          EXPECT_EQ(f.arr[i], final_arr[i]) << name << ": sorted flag lied at " << i;
        }
}

TEST(Sorting, FrameAnnotations) {
  const SortTrace q = quick_sort_trace({3, 1, 2});
  bool saw_pivot = false;
  for (const auto& f : q) saw_pivot |= f.pivot >= 0;
  EXPECT_TRUE(saw_pivot);
  for (const auto& f : q) {
    EXPECT_TRUE(f.compare.empty() || f.compare.size() == 2);
    EXPECT_LE(f.swap.size(), 2u);
  }
  // bubble sort of an already sorted array exits after one clean pass
  EXPECT_EQ(bubble_sort_trace({1, 2, 3, 4, 5}).size(), 1u + 4u + 1u);
  EXPECT_THROW(sort_trace("heap", {1, 2}), std::invalid_argument);
}

// -------------------------------------------------------------- pathfinding
TEST(Pathfinding, HandcraftedGraphs) {
  // 1) open room: BFS walks straight through the mud (2 hops); Dijkstra pays 4 to dodge it.
  Grid g = make_grid({"SmT", "..."});
  EXPECT_EQ(done_event(bfs_trace(g)).path->size(), 3u);
  EXPECT_EQ(check_path(g, *done_event(dijkstra_trace(g)).path), 4.0);

  // 2) walled detour: a path exists down the left column and along the bottom.
  Grid g2 = make_grid({"S#.", ".#.", "..T"});
  for (auto trace : {bfs_trace(g2), dfs_trace(g2), dijkstra_trace(g2)}) {
    const auto& d = done_event(trace);
    ASSERT_TRUE(d.path.has_value());
    check_path(g2, *d.path);
  }

  // 3) sealed target: the wall column spans every row, so everyone reports no path.
  Grid g3 = make_grid({"S#T", ".#.", ".#."});
  for (auto trace : {bfs_trace(g3), dfs_trace(g3), dijkstra_trace(g3)}) EXPECT_FALSE(done_event(trace).path.has_value());

  // 4) start == target: one cell, the path is [start] itself.
  Grid g4;
  g4.cells = {kFree};
  g4.cols = g4.rows = 1;
  EXPECT_EQ(*done_event(bfs_trace(g4)).path, (std::vector<int>{0}));

  // 5) BFS shortest-hop guarantee on a snake maze: 11 nodes (hand-computed).
  Grid g5 = make_grid({"S........", "####.####", "........T"});
  ASSERT_TRUE(done_event(bfs_trace(g5)).path.has_value());
  EXPECT_EQ(done_event(bfs_trace(g5)).path->size(), 11u);
}

TEST(Pathfinding, DijkstraOptimalityAndSettleOrder) {
  // (a) path cost equals an independent Bellman-Ford-style relaxation;
  // (b) settle order is non-decreasing in distance.
  Lcg rng{777};
  for (int t = 0; t < 25; ++t) {
    Grid g;
    g.rows = 8;
    g.cols = 10;
    g.cells.resize(80);
    for (auto& c : g.cells) {
      const double x = rng.next();
      c = x < 0.25 ? kWall : x < 0.45 ? kMud : kFree;
    }
    g.start = 0;
    g.target = 79;
    g.cells[g.start] = g.cells[g.target] = kFree;

    const GridTrace trace = dijkstra_trace(g);
    double last = 0;
    for (const GridEvent& e : trace)
      if (e.type == GridEvent::kVisit) {
        EXPECT_GE(e.dist + 1e-9, last) << "settle distances must be non-decreasing";
        last = e.dist;
      }
    std::vector<double> ref(80, kInfinity);
    ref[g.start] = 0;
    for (int round = 0; round < 80; ++round) {
      bool changed = false;
      for (int u = 0; u < 80; ++u) {
        if (g.cells[u] == kWall || ref[u] == kInfinity) continue;
        for (int v : grid_neighbors(u, g.cols, g.rows)) {
          if (g.cells[v] == kWall) continue;
          if (ref[u] + cost_of(g.cells[v]) < ref[v]) { ref[v] = ref[u] + cost_of(g.cells[v]); changed = true; }
        }
      }
      if (!changed) break;
    }
    const auto& d = done_event(trace);
    if (d.path) {
      EXPECT_NEAR(check_path(g, *d.path), ref[g.target], 1e-9);
    } else {
      EXPECT_EQ(ref[g.target], kInfinity) << "no path reported but one exists";
    }
  }
}

TEST(Pathfinding, BfsAndDfsEventsAreConsistent) {
  Grid g = make_grid({"S...", ".##.", "...T"});
  for (auto trace : {bfs_trace(g), dfs_trace(g)}) {
    std::set<int> visited;
    for (const GridEvent& e : trace) {
      if (e.type == GridEvent::kVisit) {
        EXPECT_TRUE(visited.insert(e.node).second) << "node visited twice";
      }
      if (e.type == GridEvent::kFrontier) {
        EXPECT_NE(g.cells[e.node], kWall);
      }
    }
    EXPECT_TRUE(visited.count(g.target));
  }
}

TEST(Pathfinding, GridNeighborOrderIsFixed) {
  // up, right, down, left
  EXPECT_EQ(grid_neighbors(4, 3, 3), (std::vector<int>{1, 5, 7, 3}));
  EXPECT_EQ(grid_neighbors(0, 3, 3), (std::vector<int>{1, 3}));
}

TEST(Pathfinding, RejectsMalformedGrids) {
  Grid g = make_grid({"S.T"});
  g.cells.pop_back();
  EXPECT_THROW(path_trace("bfs", g), std::invalid_argument);
  g = make_grid({"S.T"});
  g.target = 99;
  EXPECT_THROW(path_trace("bfs", g), std::invalid_argument);
  g.target = 2;
  EXPECT_THROW(path_trace("astar", g), std::invalid_argument);
}

TEST(MinHeapTest, PopsInSortedOrder) {
  MinHeap h;
  const std::vector<int> vals = {5, 3, 8, 1, 9, 2, 7, 2, 0};
  for (int v : vals) h.push({double(v), v});
  std::vector<int> got;
  while (h.size()) got.push_back(int(h.pop().first));
  EXPECT_EQ(got, sorted_copy(vals));
}

// ------------------------------------------------------- end-to-end cases
TEST(Pathfinding, DijkstraRoutesAroundMudAndReportsCost) {
  const Grid g = make_grid({"SmT", "..."});
  const GridTrace t = path_trace("dijkstra", g);
  const auto& done = done_event(t);
  ASSERT_TRUE(done.path.has_value());
  EXPECT_EQ(*done.path, (std::vector<int>{0, 3, 4, 5, 2}));  // around the mud at index 1
  EXPECT_EQ(path_cost(g, *done.path), 4);
  EXPECT_EQ(t.front().type, GridEvent::kVisit);  // first event: settle the start
}

TEST(Pathfinding, NoRouteGivesNoPath) {
  const GridTrace t = path_trace("bfs", make_grid({"S#T"}));
  EXPECT_FALSE(done_event(t).path.has_value());
}

TEST(Sorting, RejectsUnknownAlgorithm) {
  EXPECT_THROW(sort_trace("nope", {1, 2}), std::invalid_argument);
  EXPECT_THROW(path_trace("nope", make_grid({"ST"})), std::invalid_argument);
}
