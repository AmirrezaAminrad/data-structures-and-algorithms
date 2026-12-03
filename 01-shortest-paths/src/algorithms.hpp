// Dijkstra, Bellman-Ford, A* and Johnson's on the shared Graph type.
//
// Every function returns its result together with a Stats object counting
// heap pops, edge-relaxation attempts and settled nodes, so benchmarks can
// report *work done*, not just wall-clock time.
//
// Distances are int64 with kInf marking unreachable nodes.
#pragma once
#include <algorithm>
#include <cmath>
#include <functional>
#include <optional>
#include <queue>
#include <stdexcept>
#include <string>
#include <tuple>
#include <vector>

#include "graph.hpp"

namespace sp {

// Operation counters:
//  heap_pops        entries removed from the priority queue (Dijkstra/A*) -
//                   more than nodes settled because of lazy-deletion duplicates
//  edge_relaxations relaxation attempts, i.e. edge scans (Bellman-Ford's unit)
//  nodes_settled    nodes whose distance was declared final
struct Stats {
  std::uint64_t heap_pops = 0, edge_relaxations = 0, nodes_settled = 0;
  void add(const Stats& o) {
    heap_pops += o.heap_pops;
    edge_relaxations += o.edge_relaxations;
    nodes_settled += o.nodes_settled;
  }
};

struct SsspResult {
  std::vector<Weight> dist;  // kInf = unreachable
  Stats stats;
};

inline void require_node(const Graph& g, int source) {
  if (!g.has_node(source)) throw std::out_of_range("source " + std::to_string(source) + " not in graph");
}

// Single-source shortest paths with non-negative weights.
//
// Lazy-deletion Dijkstra: std::priority_queue has no decrease-key, so every
// improvement pushes a new entry and stale pops (d > dist[u]) are skipped.
// Each relaxation pushes at most one entry, so the heap holds O(E) entries
// and the total is O((V+E) log V).
//
// With `target` >= 0 it stops as soon as the target is settled (its distance
// is provably final) - the fair like-for-like task against A*.
inline SsspResult dijkstra(const Graph& g, int source, int target = -1) {
  require_node(g, source);
  SsspResult r{std::vector<Weight>(g.num_nodes(), kInf), {}};
  using Item = std::pair<Weight, int>;
  std::priority_queue<Item, std::vector<Item>, std::greater<>> pq;
  r.dist[source] = 0;
  pq.push({0, source});
  while (!pq.empty()) {
    auto [d, u] = pq.top();
    pq.pop();
    ++r.stats.heap_pops;
    if (d > r.dist[u]) continue;  // stale duplicate entry
    ++r.stats.nodes_settled;
    if (u == target) break;       // a settled node's distance is final
    for (const Arc& a : g.out(u)) {
      ++r.stats.edge_relaxations;
      const Weight nd = d + a.w;
      // Strict '<': a node is pushed only when its tentative distance improves.
      if (nd < r.dist[a.to]) {
        r.dist[a.to] = nd;
        pq.push({nd, a.to});
      }
    }
  }
  return r;
}

// Single-source shortest paths allowing negative weights. O(V*E): up to V
// passes over every edge; a pass that changes nothing proves all distances
// final, so it exits early (on random graphs a handful of passes suffice).
// Undefined if a negative cycle is reachable - check has_negative_cycle().
inline SsspResult bellman_ford(const Graph& g, int source) {
  require_node(g, source);
  SsspResult r{std::vector<Weight>(g.num_nodes(), kInf), {}};
  r.dist[source] = 0;
  const std::vector<Edge> edges = g.edges();  // flatten once; the pass loop rescans it
  for (int pass = 0; pass < g.num_nodes(); ++pass) {
    bool changed = false;
    for (const Edge& e : edges) {
      ++r.stats.edge_relaxations;
      if (r.dist[e.u] != kInf) {
        const Weight nd = r.dist[e.u] + e.w;
        if (nd < r.dist[e.v]) {
          r.dist[e.v] = nd;
          changed = true;
        }
      }
    }
    if (!changed) break;
  }
  return r;
}

namespace detail {
// Bellman-Ford from a virtual super-source with 0-weight edges to every node
// (all potentials start at 0). Fills h[0..n) and returns true iff the n-th
// pass could still relax something (=> a negative cycle exists).
inline bool potentials(const std::vector<Edge>& edges, int n, std::vector<Weight>& h) {
  h.assign(n, 0);
  for (int pass = 0; pass < n; ++pass) {
    bool changed = false;
    for (const Edge& e : edges)
      if (h[e.u] + e.w < h[e.v]) {
        h[e.v] = h[e.u] + e.w;
        changed = true;
      }
    if (!changed) return false;
  }
  return true;
}
}  // namespace detail

// True iff the graph contains a cycle of strictly negative total weight,
// anywhere (not only reachable from some source). O(V*E).
inline bool has_negative_cycle(const Graph& g) {
  std::vector<Weight> h;
  return detail::potentials(g.edges(), g.num_nodes(), h);
}

struct PathResult {
  std::optional<Weight> cost;  // nullopt: target unreachable
  std::vector<int> path;
  Stats stats;
};

// Point-to-point shortest path with an admissible heuristic: same lazy heap as
// Dijkstra but priority f = g + h. Admissibility (h never overestimates)
// preserves optimality; our heuristics are also *consistent*
// (h(u) <= w(u,v) + h(v)), which makes a settled node's distance final.
inline PathResult a_star(const Graph& g, int source, int target,
                         const std::function<double(int)>& heuristic) {
  PathResult r;
  const int n = g.num_nodes();
  std::vector<Weight> g_cost(n, kInf);
  std::vector<int> parent(n, -1);
  std::vector<char> closed(n, 0);
  using Item = std::tuple<double, Weight, int>;  // (f, g, node)
  std::priority_queue<Item, std::vector<Item>, std::greater<>> pq;
  g_cost[source] = 0;
  pq.push({heuristic(source), 0, source});
  while (!pq.empty()) {
    auto [f, d, u] = pq.top();
    (void)f;
    pq.pop();
    ++r.stats.heap_pops;
    if (closed[u] || d > g_cost[u]) continue;  // stale: a better path was already expanded
    closed[u] = 1;
    ++r.stats.nodes_settled;
    if (u == target) {
      for (int v = u; v != -1; v = parent[v]) r.path.push_back(v);
      std::reverse(r.path.begin(), r.path.end());
      r.cost = d;
      return r;
    }
    for (const Arc& a : g.out(u)) {
      ++r.stats.edge_relaxations;
      const Weight nd = d + a.w;
      if (nd < g_cost[a.to]) {
        g_cost[a.to] = nd;
        parent[a.to] = u;
        pq.push({double(nd) + heuristic(a.to), nd, a.to});
      }
    }
  }
  return r;
}

// Straight-line distance in grid units: admissible when every edge weighs >= 1
// (a step costs at least 1 and shortens the straight-line distance by at most
// its own length). Requires grid coordinates.
inline std::function<double(int)> euclidean_heuristic(const Graph& g, int target) {
  const auto [tr, tc] = g.coord(target);
  return [&g, tr, tc](int u) {
    const auto [r, c] = g.coord(u);
    return std::hypot(r - tr, c - tc);
  };
}

struct AllPairsResult {
  std::vector<std::vector<Weight>> dist;  // dist[src][dst], kInf = unreachable
  Stats stats;
};

// All-pairs shortest paths tolerating negative weights (no negative cycles).
// One Bellman-Ford O(V*E) + V Dijkstra runs => O(V*E*log V) total, the reason
// Johnson's beats repeated Bellman-Ford's O(V^2*E).
//
// Reweighting trick: the potentials h satisfy w(u,v) + h(u) - h(v) >= 0 for
// every edge, making all weights non-negative without changing which paths
// are shortest; un-reweighting gives d(s,v) = d'(s,v) - h(s) + h(v).
//
// Throws std::invalid_argument on a negative cycle.
inline AllPairsResult johnsons(const Graph& g) {
  const int n = g.num_nodes();
  const std::vector<Edge> edges = g.edges();
  std::vector<Weight> h;
  if (detail::potentials(edges, n, h)) throw std::invalid_argument("graph contains a negative cycle");

  Graph reweighted(n);
  for (const Edge& e : edges) reweighted.add_edge(e.u, e.v, e.w + h[e.u] - h[e.v]);

  AllPairsResult r;
  r.dist.resize(n);
  for (int s = 0; s < n; ++s) {
    SsspResult d = dijkstra(reweighted, s);
    r.stats.add(d.stats);
    for (int v = 0; v < n; ++v)
      if (d.dist[v] != kInf) d.dist[v] += h[v] - h[s];
    r.dist[s] = std::move(d.dist);
  }
  return r;
}

}  // namespace sp
