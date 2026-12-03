// Disjoint-set (union-find) structures: the real thing plus two deliberately
// crippled variants used by the benchmark to show *why* the optimizations matter.
//
// UnionFind combines the two classic optimizations:
//  - union by size: hang the smaller tree under the larger, bounding every
//    tree's height by O(log n) before compression;
//  - path compression: after walking to the root, re-point every node on the
//    path directly at it.
// Together: O(alpha(n)) amortized per operation (Tarjan). Finds are iterative.
#pragma once
#include <cstddef>
#include <numeric>
#include <stdexcept>
#include <string>
#include <utility>
#include <vector>

namespace uf {

class UnionFind {
 public:
  explicit UnionFind(std::size_t n) : parent_(n), size_(n, 1), components_(n) {
    std::iota(parent_.begin(), parent_.end(), std::size_t{0});
  }

  // Root of x's tree, flattening the path on the way out (two passes).
  std::size_t find(std::size_t x) {
    if (x >= parent_.size()) throw std::out_of_range("node " + std::to_string(x) + " out of range");
    std::size_t root = x;
    while (parent_[root] != root) root = parent_[root];
    while (parent_[x] != root) x = std::exchange(parent_[x], root);
    return root;
  }

  // Merge the trees of a and b; true iff they were separate (Kruskal's cycle test).
  bool unite(std::size_t a, std::size_t b) {
    std::size_t ra = find(a), rb = find(b);
    if (ra == rb) return false;
    if (size_[ra] < size_[rb]) std::swap(ra, rb);
    parent_[rb] = ra;
    size_[ra] += size_[rb];
    --components_;
    return true;
  }

  bool connected(std::size_t a, std::size_t b) { return find(a) == find(b); }
  std::size_t components() const { return components_; }
  std::size_t component_size(std::size_t x) { return size_[find(x)]; }
  const std::vector<std::size_t>& parent() const { return parent_; }

 private:
  std::vector<std::size_t> parent_, size_;
  std::size_t components_;
};

// No union-by-size, no compression: trees can degenerate into length-n chains.
class NaiveUnionFind {
 public:
  explicit NaiveUnionFind(std::size_t n) : parent_(n), components_(n) {
    std::iota(parent_.begin(), parent_.end(), std::size_t{0});
  }
  std::size_t find(std::size_t x) const {
    while (parent_[x] != x) x = parent_[x];
    return x;
  }
  bool unite(std::size_t a, std::size_t b) {
    const std::size_t ra = find(a), rb = find(b);
    if (ra == rb) return false;
    parent_[rb] = ra;  // arbitrary direction: this is the flaw
    --components_;
    return true;
  }
  bool connected(std::size_t a, std::size_t b) const { return find(a) == find(b); }
  std::size_t components() const { return components_; }
  const std::vector<std::size_t>& parent() const { return parent_; }

 private:
  std::vector<std::size_t> parent_;
  std::size_t components_;
};

// Union by rank without path compression: O(log n) per find.
class RankOnlyUnionFind {
 public:
  explicit RankOnlyUnionFind(std::size_t n) : parent_(n), rank_(n, 0), components_(n) {
    std::iota(parent_.begin(), parent_.end(), std::size_t{0});
  }
  std::size_t find(std::size_t x) const {
    while (parent_[x] != x) x = parent_[x];
    return x;
  }
  bool unite(std::size_t a, std::size_t b) {
    std::size_t ra = find(a), rb = find(b);
    if (ra == rb) return false;
    if (rank_[ra] < rank_[rb]) std::swap(ra, rb);
    parent_[rb] = ra;
    if (rank_[ra] == rank_[rb]) ++rank_[ra];  // only equal-rank merges grow the tree
    --components_;
    return true;
  }
  bool connected(std::size_t a, std::size_t b) const { return find(a) == find(b); }
  std::size_t components() const { return components_; }
  const std::vector<std::size_t>& parent() const { return parent_; }

 private:
  std::vector<std::size_t> parent_, rank_;
  std::size_t components_;
};

}  // namespace uf
