// A* and Dijkstra on the road graph - point-to-point, with expansion counters,
// so the heuristic's effect is measurable, not just claimed.
//
// Both share one lazy-deletion binary-heap engine; the ONLY difference is the
// priority: f = g + h(u) for A* versus f = g for Dijkstra. That isolates
// exactly what the heuristic contributes.
#pragma once
#include <algorithm>
#include <functional>
#include <limits>
#include <optional>
#include <queue>
#include <tuple>
#include <vector>

#include "road_graph.hpp"

namespace route {

struct SearchResult {
  std::optional<double> cost;  // meters; nullopt if the target is unreachable
  std::vector<int> path;       // node indices source..target
  int expansions = 0;          // nodes settled
};

inline constexpr int kNoTarget = -1;

namespace detail {
inline SearchResult search(const RoadGraph& g, int source, int target,
                           const std::function<double(int)>& h, std::vector<double>* all_dist = nullptr) {
  const double inf = std::numeric_limits<double>::infinity();
  const int n = g.num_nodes();
  std::vector<double> g_cost(n, inf);
  std::vector<int> parent(n, -1);
  std::vector<char> closed(n, 0);
  using Item = std::tuple<double, double, int>;  // (f, g, node)
  std::priority_queue<Item, std::vector<Item>, std::greater<>> pq;
  SearchResult r;
  g_cost[source] = 0.0;
  pq.push({h(source), 0.0, source});
  while (!pq.empty()) {
    auto [f, d, u] = pq.top();
    (void)f;
    pq.pop();
    if (closed[u] || d > g_cost[u]) continue;  // stale heap entry (lazy deletion)
    closed[u] = 1;
    ++r.expansions;
    if (u == target) {
      for (int v = u; v != -1; v = parent[v]) r.path.push_back(v);
      std::reverse(r.path.begin(), r.path.end());
      r.cost = d;
      return r;
    }
    for (const Arc& a : g.adj[u]) {
      const double nd = d + a.meters;
      if (nd < g_cost[a.to]) {
        g_cost[a.to] = nd;
        parent[a.to] = u;
        pq.push({nd + h(a.to), nd, a.to});
      }
    }
  }
  if (all_dist) *all_dist = std::move(g_cost);
  return r;
}
}  // namespace detail

// Optimal with the haversine heuristic: straight-line distance never
// overestimates road distance (edge weights ARE geographic lengths).
inline SearchResult a_star(const RoadGraph& g, int source, int target) {
  const Coord t = g.coords[target];
  return detail::search(g, source, target, [&](int u) {
    return haversine_m(g.coords[u].lat, g.coords[u].lon, t.lat, t.lon);
  });
}

// A* with h = 0 - the baseline the heuristic is judged against.
inline SearchResult dijkstra(const RoadGraph& g, int source, int target) {
  return detail::search(g, source, target, [](int) { return 0.0; });
}

// Full single-source distances (infinity = unreachable); used by the
// admissibility tests to get every node's true distance in one pass.
inline std::vector<double> shortest_distances(const RoadGraph& g, int source) {
  std::vector<double> dist;
  detail::search(g, source, kNoTarget, [](int) { return 0.0; }, &dist);
  return dist;
}

}  // namespace route
