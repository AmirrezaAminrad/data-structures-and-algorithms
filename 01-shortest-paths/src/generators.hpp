// Deterministic graph generators for the benchmark suite.
//
// All generators take an explicit seed so every benchmark run and test uses
// identical graphs. Families:
//  - sparse_random    m = Theta(V)    Dijkstra's home turf
//  - dense_random     m = Theta(V^2)  where adjacency-matrix thinking pays off
//  - negative_random  mixed signs, free of negative cycles by construction
//  - grid_graph       4-connected lattice with coordinates for A*
#pragma once
#include <random>

#include "graph.hpp"

namespace sp {

namespace detail {
struct Rng {
  std::mt19937_64 gen;
  explicit Rng(std::uint64_t seed) : gen(seed) {}
  int below(int n) { return int(std::uniform_int_distribution<int>(0, n - 1)(gen)); }
  Weight between(Weight lo, Weight hi) { return std::uniform_int_distribution<Weight>(lo, hi)(gen); }
  double unit() { return std::uniform_real_distribution<double>(0.0, 1.0)(gen); }
};
}  // namespace detail

// Directed graph with avg_degree*n edge draws and weights in [1, max_w].
// Self-loops are skipped (they can never help with positive weights).
inline Graph sparse_random(int n, int avg_degree = 4, Weight max_w = 10, std::uint64_t seed = 0) {
  detail::Rng rng(seed);
  Graph g(n);
  for (int i = 0; i < avg_degree * n; ++i) {
    const int u = rng.below(n), v = rng.below(n);
    if (u != v) g.add_edge(u, v, rng.between(1, max_w));
  }
  return g;
}

// Each ordered pair is an edge with probability edge_prob => m = Theta(V^2).
inline Graph dense_random(int n, double edge_prob = 0.25, Weight max_w = 10, std::uint64_t seed = 0) {
  detail::Rng rng(seed);
  Graph g(n);
  for (int u = 0; u < n; ++u)
    for (int v = 0; v < n; ++v)
      if (u != v && rng.unit() < edge_prob) g.add_edge(u, v, rng.between(1, max_w));
  return g;
}

// Random graph with negative weights, provably free of negative cycles.
//
// An i.i.d. draw cannot work at benchmark sizes (at n=250 essentially every
// draw contains *some* negative cycle). Instead give every node a random
// integer potential phi(v) in [0, pot_range] and set
//     w(u, v) = base(u, v) + phi(u) - phi(v),   base in [0, base_max].
// Around any cycle the potential terms telescope, so a cycle's weight equals
// its base-weight sum, which is >= 0 - while ~15% of edges still come out
// negative, enough to make Dijkstra invalid and Bellman-Ford necessary.
inline Graph negative_random(int n, int avg_degree = 3, Weight base_max = 10, int pot_range = 8,
                             std::uint64_t seed = 0) {
  detail::Rng rng(seed);
  Graph g(n);
  std::vector<int> phi(n);
  for (int& p : phi) p = int(rng.between(0, pot_range));
  for (int i = 0; i < avg_degree * n; ++i) {
    const int u = rng.below(n), v = rng.below(n);
    if (u != v) g.add_edge(u, v, rng.between(0, base_max) + phi[u] - phi[v]);
  }
  return g;
}

inline int grid_id(int k, int row, int col) { return row * k + col; }

// k x k 4-connected lattice with coordinates (what makes the Euclidean
// heuristic admissible for A*: every step costs >= 1). Each undirected
// neighbour pair becomes two directed edges, so m ~ 4V.
inline Graph grid_graph(int k, Weight max_w = 4, std::uint64_t seed = 0) {
  detail::Rng rng(seed);
  Graph g(k * k);
  for (int r = 0; r < k; ++r)
    for (int c = 0; c < k; ++c) g.add_node(grid_id(k, r, c), {double(r), double(c)}, true);
  for (int r = 0; r < k; ++r)
    for (int c = 0; c < k; ++c) {
      if (r + 1 < k) g.add_undirected_edge(grid_id(k, r, c), grid_id(k, r + 1, c), rng.between(1, max_w));
      if (c + 1 < k) g.add_undirected_edge(grid_id(k, r, c), grid_id(k, r, c + 1), rng.between(1, max_w));
    }
  return g;
}

}  // namespace sp
