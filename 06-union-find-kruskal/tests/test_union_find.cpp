// Union-find tests: correctness vs an independent BFS reference, plus the
// tree-depth contrasts that show each optimization doing its job.
#include <gtest/gtest.h>

#include <cmath>
#include <queue>
#include <random>

#include "union_find.hpp"

using namespace uf;

namespace {

using Edges = std::vector<std::pair<int, int>>;

std::vector<bool> bfs_reachable(int n, const Edges& edges, int src) {
  std::vector<std::vector<int>> adj(n);
  for (auto [u, v] : edges) { adj[u].push_back(v); adj[v].push_back(u); }
  std::vector<bool> seen(n, false);
  seen[src] = true;
  std::queue<int> q;
  q.push(src);
  while (!q.empty()) {
    int u = q.front(); q.pop();
    for (int v : adj[u]) if (!seen[v]) { seen[v] = true; q.push(v); }
  }
  return seen;
}

int n_components_bfs(int n, const Edges& edges) {
  std::vector<bool> seen(n, false);
  int count = 0;
  for (int s = 0; s < n; ++s) {
    if (seen[s]) continue;
    ++count;
    auto r = bfs_reachable(n, edges, s);
    for (int x = 0; x < n; ++x) seen[x] = seen[x] || r[x];
  }
  return count;
}

template <class UF>
int max_depth(const UF& u) {
  const auto& p = u.parent();
  int worst = 0;
  for (std::size_t x = 0; x < p.size(); ++x) {
    int d = 0;
    for (std::size_t cur = x; p[cur] != cur; cur = p[cur]) ++d;
    worst = std::max(worst, d);
  }
  return worst;
}

template <class UF>
class Variants : public ::testing::Test {};
using AllVariants = ::testing::Types<UnionFind, RankOnlyUnionFind, NaiveUnionFind>;
TYPED_TEST_SUITE(Variants, AllVariants);

}  // namespace

TYPED_TEST(Variants, MatchesBfsAfterRandomUnions) {
  std::mt19937 rng(10);
  const int n = 30;
  TypeParam dsu(n);
  Edges edges;
  auto rnd = [&] { return int(rng() % n); };
  for (int step = 0; step < 200; ++step) {
    int u = rnd(), v = rnd();
    if (dsu.unite(u, v)) edges.push_back({u, v});
    for (int k = 0; k < 4; ++k) {
      int a = rnd(), b = rnd();
      ASSERT_EQ(dsu.connected(a, b), bfs_reachable(n, edges, a)[b])
          << "step " << step << ": connected(" << a << "," << b << ") disagrees with BFS";
    }
    ASSERT_EQ(int(dsu.components()), n_components_bfs(n, edges));
  }
}

TEST(UnionFindBasics, ComponentsCount) {
  UnionFind d(6);
  EXPECT_EQ(d.components(), 6u);
  d.unite(0, 1);
  d.unite(2, 3);
  EXPECT_EQ(d.components(), 4u);
  d.unite(1, 3);
  EXPECT_EQ(d.components(), 3u);
  d.unite(3, 0);
  EXPECT_EQ(d.components(), 3u);
  d.unite(4, 5);
  EXPECT_EQ(d.components(), 2u);
}

TEST(UnionFindBasics, UnionReturnsMergeFlag) {
  UnionFind d(4);
  EXPECT_TRUE(d.unite(0, 1));
  EXPECT_FALSE(d.unite(1, 0));
  EXPECT_FALSE(d.unite(0, 0));
}

TEST(UnionFindBasics, ComponentSize) {
  UnionFind d(10);
  for (int k = 1; k < 5; ++k) d.unite(0, k);
  EXPECT_EQ(d.component_size(3), 5u);
  EXPECT_EQ(d.component_size(0), 5u);
}

TEST(UnionFindBasics, OutOfRangeThrows) {
  UnionFind d(5);
  EXPECT_THROW(d.find(5), std::out_of_range);
  EXPECT_THROW(d.find(std::size_t(-1)), std::out_of_range);
}

TEST(UnionFindBasics, EmptyAndSingleton) {
  EXPECT_EQ(UnionFind(0).components(), 0u);
  UnionFind d(1);
  EXPECT_EQ(d.find(0), 0u);
  EXPECT_TRUE(d.connected(0, 0));
}

// The benchmark shows cost; these show the *shape* reasons.
TEST(TreeShape, CompressionKeepsChainsFlat) {
  const int n = 2000;
  UnionFind d(n);
  for (int i = 0; i < n - 1; ++i) d.unite(i + 1, i);
  EXPECT_LE(max_depth(d), 3);
}

TEST(TreeShape, NaiveBuildsFullChains) {
  const int n = 500;
  NaiveUnionFind d(n);
  for (int i = 0; i < n - 1; ++i) d.unite(i + 1, i);
  EXPECT_EQ(max_depth(d), n - 1);
}

TEST(TreeShape, RankOnlyStaysLogarithmic) {
  const int n = 2000;
  RankOnlyUnionFind d(n);
  for (int i = 0; i < n - 1; ++i) d.unite(i + 1, i);
  EXPECT_LE(max_depth(d), int(std::ceil(std::log2(n))) + 2);
}

TEST(TreeShape, FindIsIdempotentAndFlattening) {
  UnionFind d(100);
  for (int i = 0; i < 99; ++i) d.unite(i + 1, i);
  auto r1 = d.find(50);
  EXPECT_LE(max_depth(d), 1);
  EXPECT_EQ(d.find(50), r1);
}
