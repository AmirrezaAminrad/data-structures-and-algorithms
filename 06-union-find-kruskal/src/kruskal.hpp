// Kruskal's minimum spanning tree on union-find, with lazy Prim as an
// independent cross-check. Nodes are 0..n-1.
#pragma once
#include <algorithm>
#include <cstdint>
#include <functional>
#include <queue>
#include <tuple>
#include <utility>
#include <vector>

#include "union_find.hpp"

namespace uf {

struct Edge {
  int u, v;
  std::int64_t w;
  bool operator==(const Edge&) const = default;
};

struct Mst {
  std::int64_t total = 0;
  std::vector<Edge> edges;
  bool operator==(const Mst&) const = default;
};

// For a connected graph: a spanning tree of n-1 edges; otherwise a minimum
// spanning forest (n - components edges). Ties broken by (w, u, v).
inline Mst kruskal_mst(int n, const std::vector<Edge>& edges) {
  std::vector<Edge> sorted = edges;
  std::sort(sorted.begin(), sorted.end(), [](const Edge& a, const Edge& b) {
    return std::tie(a.w, a.u, a.v) < std::tie(b.w, b.u, b.v);
  });
  UnionFind dsu(n);
  Mst out;
  for (const Edge& e : sorted) {
    if (dsu.unite(e.u, e.v)) {
      out.total += e.w;
      out.edges.push_back(e);
      if (int(out.edges.size()) == n - 1) break;
    }
  }
  return out;
}

// Lazy Prim from node 0 (spans only node 0's component).
inline Mst prim_mst(int n, const std::vector<Edge>& edges) {
  std::vector<std::vector<std::pair<std::int64_t, int>>> adj(n);
  for (const Edge& e : edges) {
    adj[e.u].push_back({e.w, e.v});
    adj[e.v].push_back({e.w, e.u});
  }
  using Item = std::tuple<std::int64_t, int, int>;  // (weight-to-tree, node, parent)
  std::priority_queue<Item, std::vector<Item>, std::greater<>> heap;
  std::vector<bool> seen(n, false);
  Mst out;
  if (n == 0) return out;
  heap.push({0, 0, -1});
  int count = 0;
  while (!heap.empty() && count < n) {
    auto [w, u, parent] = heap.top();
    heap.pop();
    if (seen[u]) continue;
    seen[u] = true;
    ++count;
    out.total += w;
    if (parent != -1) out.edges.push_back({parent, u, w});
    for (auto [wv, v] : adj[u])
      if (!seen[v]) heap.push({wv, v, u});
  }
  return out;
}

}  // namespace uf
