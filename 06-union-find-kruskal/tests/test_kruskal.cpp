// Kruskal's MST tests, cross-validated against an independent Prim run: if
// both agree on total weight across many random graphs (ties, parallel edges,
// self-loops) both are almost certainly right.
#include <gtest/gtest.h>

#include <algorithm>
#include <map>
#include <random>

#include "kruskal.hpp"

using namespace uf;

namespace {

std::vector<Edge> random_graph(std::mt19937& rng, int n, int m, int max_w = 20,
                               bool self_loops = true) {
  std::vector<Edge> edges;
  for (int i = 0; i < m; ++i) {
    int u = rng() % n, v = rng() % n;
    if (u == v && !self_loops) v = (v + 1) % n;
    edges.push_back({u, v, std::int64_t(rng() % max_w) + 1});
  }
  return edges;
}

void expect_acyclic(int n, const std::vector<Edge>& chosen) {
  UnionFind d(n);
  for (const Edge& e : chosen) EXPECT_TRUE(d.unite(e.u, e.v)) << "chosen edges contain a cycle";
}

std::vector<Edge> sorted_edges(std::vector<Edge> e) {
  std::sort(e.begin(), e.end(), [](const Edge& a, const Edge& b) {
    return std::tie(a.u, a.v, a.w) < std::tie(b.u, b.v, b.w);
  });
  return e;
}

}  // namespace

TEST(Kruskal, KnownGraph) {
  std::vector<Edge> edges = {{0, 1, 1}, {1, 2, 2}, {0, 2, 2}, {2, 3, 1}};
  Mst m = kruskal_mst(4, edges);
  EXPECT_EQ(m.total, 4);
  // Weight-2 tie between (0,2) and (1,2): the (w,u,v) tie-break picks (0,2).
  EXPECT_EQ(sorted_edges(m.edges), (std::vector<Edge>{{0, 1, 1}, {0, 2, 2}, {2, 3, 1}}));
}

TEST(Kruskal, AgreesWithPrimOnRandomGraphs) {
  // Prim only spans its start component, so compare Kruskal's forest weight
  // with Prim summed over every component.
  std::mt19937 rng(20);
  for (int trial = 0; trial < 40; ++trial) {
    int n = 2 + rng() % 11, m = 1 + rng() % 30;
    auto edges = random_graph(rng, n, m);
    Mst k = kruskal_mst(n, edges);

    std::vector<std::vector<int>> adj(n);
    for (const Edge& e : edges)
      if (e.u != e.v) { adj[e.u].push_back(e.v); adj[e.v].push_back(e.u); }
    std::vector<bool> seen(n, false);
    std::int64_t p_total = 0;
    for (int s = 0; s < n; ++s) {
      if (seen[s]) continue;
      std::vector<int> comp, stack = {s};
      seen[s] = true;
      while (!stack.empty()) {
        int x = stack.back(); stack.pop_back();
        comp.push_back(x);
        for (int y : adj[x]) if (!seen[y]) { seen[y] = true; stack.push_back(y); }
      }
      std::sort(comp.begin(), comp.end());
      std::map<int, int> relabel;
      for (std::size_t i = 0; i < comp.size(); ++i) relabel[comp[i]] = int(i);
      std::vector<Edge> ce;
      for (const Edge& e : edges)
        if (relabel.count(e.u) && relabel.count(e.v))
          ce.push_back({relabel[e.u], relabel[e.v], e.w});
      p_total += prim_mst(int(comp.size()), ce).total;
    }
    EXPECT_EQ(k.total, p_total) << "trial " << trial;
  }
}

TEST(Kruskal, ChosenEdgesFormATreeWhenConnected) {
  std::mt19937 rng(21);
  for (int trial = 0; trial < 20; ++trial) {
    int n = 2 + rng() % 14;
    std::vector<Edge> edges;
    for (int i = 0; i < n - 1; ++i) edges.push_back({i, i + 1, std::int64_t(rng() % 9) + 1});
    auto extra = random_graph(rng, n, rng() % 21, 20, false);
    edges.insert(edges.end(), extra.begin(), extra.end());
    Mst m = kruskal_mst(n, edges);
    EXPECT_EQ(int(m.edges.size()), n - 1);
    expect_acyclic(n, m.edges);
  }
}

TEST(Kruskal, SelfLoopsNeverChosen) {
  Mst m = kruskal_mst(2, {{0, 0, 1}, {0, 1, 5}, {0, 0, 1}, {1, 1, 2}});
  EXPECT_EQ(m.total, 5);
  EXPECT_EQ(m.edges, (std::vector<Edge>{{0, 1, 5}}));
}

TEST(Kruskal, ParallelEdgesCheapestWins) {
  Mst m = kruskal_mst(3, {{0, 1, 7}, {0, 1, 3}, {1, 2, 4}, {0, 1, 9}});
  EXPECT_EQ(m.total, 7);
  EXPECT_NE(std::find(m.edges.begin(), m.edges.end(), Edge{0, 1, 3}), m.edges.end());
  EXPECT_NE(std::find(m.edges.begin(), m.edges.end(), Edge{1, 2, 4}), m.edges.end());
}

TEST(Kruskal, DisconnectedGraphGivesForest) {
  Mst m = kruskal_mst(5, {{0, 1, 1}, {1, 2, 2}, {3, 4, 3}});
  EXPECT_EQ(m.edges.size(), 3u);  // 5 nodes - 2 components
  expect_acyclic(5, m.edges);
  EXPECT_EQ(m.total, 6);
}

TEST(Kruskal, EmptyGraph) {
  EXPECT_EQ(kruskal_mst(0, {}), Mst{});
  EXPECT_EQ(kruskal_mst(3, {}), Mst{});
}

TEST(Kruskal, DeterministicOnTies) {
  std::vector<Edge> edges = {{0, 1, 2}, {2, 3, 2}, {1, 2, 2}, {0, 3, 2}};
  EXPECT_EQ(kruskal_mst(4, edges), kruskal_mst(4, edges));
}

TEST(Kruskal, WeightsCanBeNegative) {
  std::vector<Edge> edges = {{0, 1, -5}, {1, 2, 3}, {0, 2, 10}};
  EXPECT_EQ(kruskal_mst(3, edges).total, -2);
  EXPECT_EQ(prim_mst(3, edges).total, -2);
}

TEST(Prim, KnownGraph) {
  Mst m = prim_mst(4, {{0, 1, 4}, {0, 2, 3}, {1, 2, 1}, {2, 3, 5}, {1, 3, 2}});
  EXPECT_EQ(m.total, 6);
  EXPECT_EQ(m.edges.size(), 3u);
}
