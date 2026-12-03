// Correctness tests for the shortest-path suite.
//
// Strategy: every algorithm is cross-validated against an independent
// Floyd-Warshall reference (trivially correct, O(V^3), fine for tiny graphs)
// on many small random instances, plus hand-built graphs for edge cases.
#include <gtest/gtest.h>

#include <algorithm>
#include <map>
#include <random>
#include <set>

#include "algorithms.hpp"
#include "generators.hpp"

using namespace sp;

namespace {

// Independent all-pairs reference.
std::vector<std::vector<Weight>> floyd_warshall(const Graph& g) {
  const int n = g.num_nodes();
  std::vector<std::vector<Weight>> d(n, std::vector<Weight>(n, kInf));
  for (int i = 0; i < n; ++i) d[i][i] = 0;
  for (const Edge& e : g.edges()) d[e.u][e.v] = std::min(d[e.u][e.v], e.w);  // min over parallel edges
  for (int k = 0; k < n; ++k)
    for (int i = 0; i < n; ++i) {
      if (d[i][k] == kInf) continue;
      for (int j = 0; j < n; ++j)
        if (d[k][j] != kInf && d[i][k] + d[k][j] < d[i][j]) d[i][j] = d[i][k] + d[k][j];
    }
  return d;
}

Graph random_graph(std::mt19937& rng, int n, bool negative = false) {
  Graph g(n);
  const int m = int(rng() % (2 * n + 1));
  for (int i = 0; i < m; ++i) {
    const int u = int(rng() % n), v = int(rng() % n);
    if (u != v) {
      // include 0 on purpose: zero-weight edges exercise the strict-improvement rule
      const Weight w = negative ? Weight(rng() % 10) - 3 : Weight(rng() % 7);
      g.add_edge(u, v, w);
    }
  }
  return g;
}

std::map<int, Weight> reachable(const std::vector<Weight>& dist) {
  std::map<int, Weight> m;
  for (int u = 0; u < int(dist.size()); ++u)
    if (dist[u] != kInf) m[u] = dist[u];
  return m;
}

}  // namespace

// ------------------------------------------------------------ single source
TEST(SingleSource, KnownGraph) {
  //        2        3
  //    0 ----> 1 ------> 3
  //    |     / |         ^
  //   7|   4/  |         |5
  //    v  /              |
  //    2 ----------------+
  Graph g;
  g.add_edge(0, 1, 2);
  g.add_edge(1, 3, 3);
  g.add_edge(0, 2, 7);
  g.add_edge(1, 2, 4);
  g.add_edge(2, 3, 5);
  const std::map<int, Weight> expected = {{0, 0}, {1, 2}, {2, 6}, {3, 5}};
  EXPECT_EQ(reachable(dijkstra(g, 0).dist), expected);
  EXPECT_EQ(reachable(bellman_ford(g, 0).dist), expected);
}

TEST(SingleSource, AgreeWithFloydWarshallNonnegative) {
  std::mt19937 rng(42);
  for (int trial = 0; trial < 30; ++trial) {
    Graph g = random_graph(rng, 1 + int(rng() % 7));
    const auto fw = floyd_warshall(g);
    EXPECT_EQ(dijkstra(g, 0).dist, fw[0]) << "trial " << trial;
    EXPECT_EQ(bellman_ford(g, 0).dist, fw[0]) << "trial " << trial;
  }
}

TEST(SingleSource, AgreeWithFloydWarshallNegative) {
  std::mt19937 rng(7);
  int checked = 0;
  while (checked < 30) {  // keep only negative-cycle-free draws
    Graph g = random_graph(rng, 1 + int(rng() % 7), true);
    if (has_negative_cycle(g)) continue;
    ++checked;
    const auto fw = floyd_warshall(g);
    EXPECT_EQ(bellman_ford(g, 0).dist, fw[0]);
    EXPECT_EQ(johnsons(g).dist[0], fw[0]);
  }
}

TEST(SingleSource, TargetEarlyExitIsExact) {
  Graph g = sparse_random(60, 4, 10, 5);
  const auto full = dijkstra(g, 0).dist;
  const auto partial = dijkstra(g, 0, 42);
  EXPECT_EQ(partial.dist[42], full[42]);  // early exit must still give the exact distance
  for (int u = 0; u < 60; ++u) {          // ...and only a subset of nodes may be discovered
    if (partial.dist[u] != kInf) {
      EXPECT_NE(full[u], kInf);
    }
  }
  EXPECT_LE(partial.stats.nodes_settled, dijkstra(g, 0).stats.nodes_settled);
}

TEST(SingleSource, UnreachableNodesAbsent) {
  Graph g;
  g.add_edge(0, 1, 1);
  g.add_edge(2, 3, 1);  // separate component
  const std::map<int, Weight> expected = {{0, 0}, {1, 1}};
  EXPECT_EQ(reachable(dijkstra(g, 0).dist), expected);
  EXPECT_EQ(reachable(bellman_ford(g, 0).dist), expected);
}

TEST(SingleSource, SourceNotInGraphThrows) {
  Graph g;
  g.add_edge(0, 1, 1);
  EXPECT_THROW(dijkstra(g, 99), std::out_of_range);
  EXPECT_THROW(bellman_ford(g, 99), std::out_of_range);
}

TEST(SingleSource, SingleNode) {
  Graph g;
  g.add_node(0);
  EXPECT_EQ(dijkstra(g, 0).dist, (std::vector<Weight>{0}));
  EXPECT_EQ(bellman_ford(g, 0).dist, (std::vector<Weight>{0}));
  EXPECT_EQ(johnsons(g).dist, (std::vector<std::vector<Weight>>{{0}}));
}

TEST(SingleSource, SelfLoopIgnored) {
  Graph g;
  g.add_edge(0, 0, 5);  // never helps: leaving and returning costs more
  g.add_edge(0, 1, 2);
  EXPECT_EQ(dijkstra(g, 0).dist, (std::vector<Weight>{0, 2}));
}

TEST(SingleSource, StatsCountersPositive) {
  Graph g = sparse_random(30, 4, 10, 1);
  const auto r = dijkstra(g, 0);
  EXPECT_GT(r.stats.edge_relaxations, 0u);
  EXPECT_GE(r.stats.heap_pops, r.stats.nodes_settled);
  EXPECT_EQ(r.stats.nodes_settled, std::uint64_t(reachable(r.dist).size()));  // every reachable node settled
}

// ----------------------------------------------------------- negative cycles
TEST(NegativeCycles, DetectionPositive) {
  Graph g;
  g.add_edge(0, 1, 1);
  g.add_edge(1, 2, 1);
  g.add_edge(2, 0, -3);  // cycle 0->1->2->0 has weight -1
  EXPECT_TRUE(has_negative_cycle(g));
  EXPECT_THROW(johnsons(g), std::invalid_argument);
}

TEST(NegativeCycles, DetectedEvenInUnreachablePart) {
  // The super-source formulation detects cycles anywhere, not just those
  // reachable from a specific source.
  Graph g;
  g.add_edge(0, 1, 2);
  g.add_edge(5, 6, 1);
  g.add_edge(6, 7, 1);
  g.add_edge(7, 5, -4);
  EXPECT_TRUE(has_negative_cycle(g));
}

TEST(NegativeCycles, CleanGraphNotFlagged) {
  EXPECT_FALSE(has_negative_cycle(negative_random(40, 3, 10, 8, 3)));
}

TEST(NegativeCycles, NegativeFamilyIsActuallyNegative) {
  // The potentials construction must produce negative weights at scale, where
  // i.i.d. negative edges would force a negative cycle to exist.
  Graph g = negative_random(300, 3, 10, 8, 11);
  const auto edges = g.edges();
  EXPECT_TRUE(std::any_of(edges.begin(), edges.end(), [](const Edge& e) { return e.w < 0; }));
  EXPECT_FALSE(has_negative_cycle(g));
}

TEST(NegativeCycles, BellmanFordFindsCorrectNegativeDistances) {
  Graph g;
  g.add_edge(0, 1, 4);
  g.add_edge(0, 2, 1);
  g.add_edge(2, 1, -2);  // 0->2->1 costs -1, beats the direct 4
  EXPECT_EQ(bellman_ford(g, 0).dist, (std::vector<Weight>{0, -1, 1}));
}

// ------------------------------------------------------------------- A*
TEST(AStar, MatchesDijkstraOnRandomGrids) {
  for (int seed = 0; seed < 5; ++seed) {
    Graph g = grid_graph(12, 4, seed);
    const int src = grid_id(12, 0, 0), tgt = grid_id(12, 11, 11);
    const PathResult r = a_star(g, src, tgt, euclidean_heuristic(g, tgt));
    ASSERT_TRUE(r.cost.has_value());
    EXPECT_EQ(*r.cost, dijkstra(g, src, tgt).dist[tgt]);
    // Path must be a real walk: edges between consecutive nodes, right
    // endpoints, costing exactly `cost`.
    ASSERT_FALSE(r.path.empty());
    EXPECT_EQ(r.path.front(), src);
    EXPECT_EQ(r.path.back(), tgt);
    Weight total = 0;
    for (std::size_t i = 1; i < r.path.size(); ++i) {
      Weight best = kInf;
      for (const Arc& a : g.out(r.path[i - 1]))
        if (a.to == r.path[i]) best = std::min(best, a.w);
      ASSERT_NE(best, kInf) << "no edge " << r.path[i - 1] << "->" << r.path[i];
      total += best;
    }
    EXPECT_EQ(total, *r.cost);
  }
}

TEST(AStar, UnreachableTarget) {
  Graph g = grid_graph(6, 4, 0);
  // Wall off the target row: drop every edge crossing from row 3 to row 4.
  Graph keep(g.num_nodes());
  for (int u = 0; u < g.num_nodes(); ++u) keep.add_node(u, g.coord(u), true);
  for (const Edge& e : g.edges()) {
    if (e.u / 6 == 3 && e.v / 6 == 4) continue;
    keep.add_edge(e.u, e.v, e.w);
  }
  const int tgt = grid_id(6, 5, 5);
  const PathResult r = a_star(keep, 0, tgt, euclidean_heuristic(keep, tgt));
  EXPECT_FALSE(r.cost.has_value());
  EXPECT_TRUE(r.path.empty());
}

TEST(AStar, AdmissibleHeuristicOnGrid) {
  // The straight-line estimate never exceeds the true remaining distance.
  Graph g = grid_graph(8, 1, 2);  // unit weights: dist = Manhattan
  const int tgt = grid_id(8, 7, 7);
  const auto h = euclidean_heuristic(g, tgt);
  // The grid is undirected, so one Dijkstra from the target gives every node's
  // true distance to it.
  const auto to_tgt = dijkstra(g, tgt).dist;
  for (int u = 0; u < g.num_nodes(); ++u) EXPECT_LE(h(u), double(to_tgt[u]) + 1e-9);
}

TEST(AStar, TargetNotInGraph) {
  Graph g = grid_graph(4, 4, 0);
  const PathResult r = a_star(g, 0, 9999, euclidean_heuristic(g, grid_id(4, 3, 3)));
  EXPECT_FALSE(r.cost.has_value());
}

// ------------------------------------------------------------- Johnson's
TEST(Johnsons, AllPairsOnKnownGraph) {
  Graph g;
  g.add_edge(0, 1, 3);
  g.add_edge(1, 2, -2);
  g.add_edge(2, 0, 1);  // total cycle weight 2: no negative cycle
  const auto r = johnsons(g);
  EXPECT_EQ(r.dist[0][2], 1);  // 0->1->2 = 3 + (-2)
  EXPECT_EQ(r.dist[2][1], 4);  // 2->0->1 = 1 + 3
  EXPECT_EQ(r.dist[0][0], 0);  // positive cycle: staying put is best
}

TEST(Johnsons, MatchesFloydWarshallOnRandomGraphs) {
  std::mt19937 rng(99);
  int checked = 0;
  while (checked < 15) {
    Graph g = random_graph(rng, 1 + int(rng() % 6), true);
    if (has_negative_cycle(g)) continue;
    ++checked;
    EXPECT_EQ(johnsons(g).dist, floyd_warshall(g));
  }
}

TEST(Johnsons, NegativeCycleThrows) {
  Graph g;
  g.add_edge(0, 1, -1);
  g.add_edge(1, 0, -1);
  EXPECT_THROW(johnsons(g), std::invalid_argument);
}
