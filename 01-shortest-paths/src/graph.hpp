// Shared graph representation for the shortest-path suite.
//
// A directed weighted graph stored as an adjacency list over dense integer
// node ids 0..n-1. Every algorithm in this project operates on exactly this
// representation so benchmark results are comparable across algorithms -
// measured differences come from the algorithms, not from the container.
//
// Optional per-node coordinates (grid generator) make geometric heuristics
// possible for A*. Grid node (row, col) of a k x k grid has id row*k + col.
#pragma once
#include <cstdint>
#include <limits>
#include <utility>
#include <vector>

namespace sp {

using Weight = std::int64_t;
inline constexpr Weight kInf = std::numeric_limits<Weight>::max() / 4;  // "unreachable"

struct Arc {
  int to;
  Weight w;
};

struct Edge {
  int u, v;
  Weight w;
};

class Graph {
 public:
  Graph() = default;
  explicit Graph(int n) : out_(n) {}

  // Ensure node `u` exists (and every id below it), optionally with a coordinate.
  void add_node(int u, std::pair<double, double> coord = {0, 0}, bool has_coord = false) {
    grow(u);
    if (has_coord) {
      if (int(coords_.size()) <= u) coords_.resize(u + 1);
      coords_[u] = coord;
    }
  }

  void add_edge(int u, int v, Weight w) {
    grow(u > v ? u : v);  // sink nodes must exist so num_nodes()/edges()/all-pairs see them
    out_[u].push_back({v, w});
  }
  void add_undirected_edge(int u, int v, Weight w) {
    add_edge(u, v, w);
    add_edge(v, u, w);
  }

  int num_nodes() const { return int(out_.size()); }
  std::size_t num_edges() const {
    std::size_t m = 0;
    for (const auto& a : out_) m += a.size();
    return m;
  }
  bool has_node(int u) const { return u >= 0 && u < num_nodes(); }
  const std::vector<Arc>& out(int u) const { return out_[u]; }

  std::vector<Edge> edges() const {
    std::vector<Edge> all;
    all.reserve(num_edges());
    for (int u = 0; u < num_nodes(); ++u)
      for (const Arc& a : out_[u]) all.push_back({u, a.to, a.w});
    return all;
  }

  bool has_coords() const { return !coords_.empty(); }
  std::pair<double, double> coord(int u) const { return coords_[u]; }

 private:
  void grow(int u) {
    if (u >= num_nodes()) out_.resize(u + 1);
  }
  std::vector<std::vector<Arc>> out_;
  std::vector<std::pair<double, double>> coords_;
};

}  // namespace sp
