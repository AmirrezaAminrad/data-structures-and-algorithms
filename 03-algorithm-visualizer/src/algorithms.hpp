// Sorting and grid-pathfinding algorithms that record a *trace*: one frame or
// event per elementary operation. The visualizer replays exactly this trace,
// so what the page animates is what the tests verify.
//
// Sorting frame: the current array, the compared pair, the written/swapped
// index(es), the quicksort pivot, and a per-index "final position" flag.
//
// Grid graph: cells are nodes, shared borders are edges. Entering a cell
// costs cost(kind) - Dijkstra uses it, BFS/DFS treat mud as plain walkable.
#pragma once
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <functional>
#include <limits>
#include <optional>
#include <stdexcept>
#include <string>
#include <utility>
#include <vector>

namespace viz {

// ------------------------------------------------------------------ sorting
struct SortFrame {
  std::vector<int> arr;           // current values
  std::vector<int> compare;       // 0 or 2 indices
  std::vector<int> swap;          // 0, 1 (merge write-back) or 2 indices
  int pivot = -1;                 // quicksort pivot index, -1 = none
  std::vector<char> sorted;       // per index: in its final position
};
using SortTrace = std::vector<SortFrame>;

namespace detail {
inline SortFrame snap(const std::vector<int>& a, const std::vector<char>& sorted, std::vector<int> compare = {},
                      std::vector<int> swap = {}, int pivot = -1) {
  return {a, std::move(compare), std::move(swap), pivot, sorted};
}

inline void ms_rec(std::vector<int>& a, std::vector<int>& tmp, int lo, int hi, const std::vector<char>& sorted,
                   SortTrace& out) {
  if (hi - lo < 2) return;
  const int mid = (lo + hi) >> 1;
  ms_rec(a, tmp, lo, mid, sorted, out);
  ms_rec(a, tmp, mid, hi, sorted, out);
  // Standard top-down merge; i/j are absolute positions in `a`, so the compare
  // highlight points at real cells on screen.
  int i = lo, j = mid, k = lo;
  while (i < mid && j < hi) {
    out.push_back(snap(a, sorted, {i, j}));
    if (a[i] <= a[j]) tmp[k++] = a[i++];
    else tmp[k++] = a[j++];
  }
  while (i < mid) tmp[k++] = a[i++];
  while (j < hi) tmp[k++] = a[j++];
  for (int t = lo; t < hi; ++t) {
    a[t] = tmp[t];
    out.push_back(snap(a, sorted, {}, {t}));  // write-back, one frame per cell
  }
}

inline void qs_rec(std::vector<int>& a, int lo, int hi, std::vector<char>& sorted, SortTrace& out) {
  if (lo > hi) return;
  if (lo == hi) {
    sorted[lo] = 1;
    out.push_back(snap(a, sorted));
    return;
  }
  // Lomuto partition, last element as pivot: j sweeps, i marks the boundary of
  // the "< pivot" zone.
  const int pivot = a[hi];
  int i = lo;
  for (int j = lo; j < hi; ++j) {
    out.push_back(snap(a, sorted, {j, hi}, {}, hi));
    if (a[j] < pivot) {
      if (i != j) {
        std::swap(a[i], a[j]);
        out.push_back(snap(a, sorted, {}, {i, j}, hi));
      }
      ++i;
    }
  }
  if (i != hi) std::swap(a[i], a[hi]);
  sorted[i] = 1;  // pivot is at its final position and never touched again
  out.push_back(snap(a, sorted, {}, {i, hi}));
  qs_rec(a, lo, i - 1, sorted, out);
  qs_rec(a, i + 1, hi, sorted, out);
}
}  // namespace detail

inline SortTrace bubble_sort_trace(std::vector<int> a) {
  SortTrace out;
  std::vector<char> sorted(a.size(), 0);
  out.push_back(detail::snap(a, sorted));
  for (int end = int(a.size()) - 1; end > 0; --end) {
    bool swapped_any = false;
    for (int i = 0; i < end; ++i) {
      out.push_back(detail::snap(a, sorted, {i, i + 1}));
      if (a[i] > a[i + 1]) {
        std::swap(a[i], a[i + 1]);
        swapped_any = true;
        out.push_back(detail::snap(a, sorted, {}, {i, i + 1}));
      }
    }
    sorted[end] = 1;  // a[end] is now the max of a[0..end]
    if (!swapped_any) {  // one clean pass => already sorted; avoids quadratic work on sorted input
      for (int k = 0; k <= end; ++k) sorted[k] = 1;
      break;
    }
  }
  if (!a.empty()) sorted[0] = 1;
  out.push_back(detail::snap(a, sorted));
  return out;
}

inline SortTrace merge_sort_trace(std::vector<int> a) {
  SortTrace out;
  std::vector<char> sorted(a.size(), 0);
  out.push_back(detail::snap(a, sorted));
  std::vector<int> tmp(a.size());
  detail::ms_rec(a, tmp, 0, int(a.size()), sorted, out);
  std::fill(sorted.begin(), sorted.end(), 1);
  out.push_back(detail::snap(a, sorted));
  return out;
}

inline SortTrace quick_sort_trace(std::vector<int> a) {
  SortTrace out;
  std::vector<char> sorted(a.size(), 0);
  out.push_back(detail::snap(a, sorted));
  detail::qs_rec(a, 0, int(a.size()) - 1, sorted, out);
  std::fill(sorted.begin(), sorted.end(), 1);
  out.push_back(detail::snap(a, sorted));
  return out;
}

inline SortTrace sort_trace(const std::string& algo, std::vector<int> input) {
  if (algo == "bubble") return bubble_sort_trace(std::move(input));
  if (algo == "merge") return merge_sort_trace(std::move(input));
  if (algo == "quick") return quick_sort_trace(std::move(input));
  throw std::invalid_argument("unknown sorting algorithm: " + algo);
}

// ------------------------------------------------------------- pathfinding
enum Cell : std::uint8_t { kFree = 0, kWall = 1, kMud = 2 };
inline constexpr double kInfinity = std::numeric_limits<double>::infinity();
inline double cost_of(std::uint8_t cell) { return cell == kFree ? 1.0 : cell == kMud ? 5.0 : kInfinity; }

struct Grid {
  std::vector<std::uint8_t> cells;
  int cols = 0, rows = 0, start = 0, target = 0;
};

// An event in a search trace.
struct GridEvent {
  enum Type { kFrontier, kVisit, kDone } type;
  int node = -1;                    // frontier / visit
  double dist = 0;                  // visit (Dijkstra: settled distance, else 0)
  std::optional<std::vector<int>> path;  // done: nullopt = no path
};
using GridTrace = std::vector<GridEvent>;

// Neighbours in a fixed order (up, right, down, left) so animations are reproducible.
inline std::vector<int> grid_neighbors(int idx, int cols, int rows) {
  const int r = idx / cols, c = idx % cols;
  std::vector<int> out;
  if (r > 0) out.push_back(idx - cols);
  if (c + 1 < cols) out.push_back(idx + 1);
  if (r + 1 < rows) out.push_back(idx + cols);
  if (c > 0) out.push_back(idx - 1);
  return out;
}

inline std::optional<std::vector<int>> build_path(const std::vector<int>& prev, int start, int target) {
  if (target != start && prev[target] == -1) return std::nullopt;
  std::vector<int> path;
  for (int u = target; u != -1; u = prev[u]) path.push_back(u);
  std::reverse(path.begin(), path.end());
  if (path.front() != start) return std::nullopt;
  return path;
}

// Array-backed binary min-heap of (key, value) pairs; sifts iteratively.
class MinHeap {
 public:
  using Item = std::pair<double, int>;
  std::size_t size() const { return a_.size(); }
  void push(Item x) {
    a_.push_back(x);
    for (std::size_t i = a_.size() - 1; i > 0;) {
      const std::size_t p = (i - 1) >> 1;
      if (a_[p].first <= a_[i].first) break;
      std::swap(a_[p], a_[i]);
      i = p;
    }
  }
  Item pop() {
    const Item top = a_.front();
    const Item last = a_.back();
    a_.pop_back();
    if (!a_.empty()) {
      a_[0] = last;
      std::size_t i = 0;
      for (;;) {
        const std::size_t l = 2 * i + 1, r = l + 1;
        std::size_t m = i;
        if (l < a_.size() && a_[l].first < a_[m].first) m = l;
        if (r < a_.size() && a_[r].first < a_[m].first) m = r;
        if (m == i) break;
        std::swap(a_[m], a_[i]);
        i = m;
      }
    }
    return top;
  }

 private:
  std::vector<Item> a_;
};

inline GridTrace bfs_trace(const Grid& g) {
  GridTrace out;
  std::vector<int> prev(g.cells.size(), -1), queue = {g.start};
  std::vector<char> seen(g.cells.size(), 0);
  seen[g.start] = 1;
  out.push_back({GridEvent::kFrontier, g.start, 0, std::nullopt});
  for (std::size_t head = 0; head < queue.size(); ++head) {  // index head: O(1) dequeues
    const int u = queue[head];
    out.push_back({GridEvent::kVisit, u, 0, std::nullopt});
    if (u == g.target) {
      out.push_back({GridEvent::kDone, -1, 0, build_path(prev, g.start, g.target)});
      return out;
    }
    for (int v : grid_neighbors(u, g.cols, g.rows))
      if (!seen[v] && g.cells[v] != kWall) {
        seen[v] = 1;
        prev[v] = u;
        queue.push_back(v);
        out.push_back({GridEvent::kFrontier, v, 0, std::nullopt});
      }
  }
  out.push_back({GridEvent::kDone, -1, 0, std::nullopt});
  return out;
}

inline GridTrace dfs_trace(const Grid& g) {
  GridTrace out;
  std::vector<int> prev(g.cells.size(), -1), stack = {g.start};
  std::vector<char> seen(g.cells.size(), 0);
  while (!stack.empty()) {
    const int u = stack.back();
    stack.pop_back();
    if (seen[u]) continue;  // a node may sit on the stack twice; the earliest pop wins
    seen[u] = 1;
    out.push_back({GridEvent::kVisit, u, 0, std::nullopt});
    if (u == g.target) {
      out.push_back({GridEvent::kDone, -1, 0, build_path(prev, g.start, g.target)});
      return out;
    }
    const auto nbrs = grid_neighbors(u, g.cols, g.rows);
    // Push in reverse so the first neighbour (up) pops first.
    for (int k = int(nbrs.size()) - 1; k >= 0; --k) {
      const int v = nbrs[k];
      if (!seen[v] && g.cells[v] != kWall) {
        prev[v] = u;
        stack.push_back(v);
        out.push_back({GridEvent::kFrontier, v, 0, std::nullopt});
      }
    }
  }
  out.push_back({GridEvent::kDone, -1, 0, std::nullopt});
  return out;
}

inline GridTrace dijkstra_trace(const Grid& g) {
  GridTrace out;
  std::vector<double> dist(g.cells.size(), kInfinity);
  std::vector<int> prev(g.cells.size(), -1);
  std::vector<char> done(g.cells.size(), 0);
  dist[g.start] = 0;
  MinHeap heap;
  heap.push({0, g.start});
  while (heap.size()) {
    const auto [d, u] = heap.pop();
    if (done[u] || d > dist[u]) continue;  // stale entry (lazy deletion)
    done[u] = 1;
    out.push_back({GridEvent::kVisit, u, d, std::nullopt});
    if (u == g.target) {
      out.push_back({GridEvent::kDone, -1, 0, build_path(prev, g.start, g.target)});
      return out;
    }
    for (int v : grid_neighbors(u, g.cols, g.rows)) {
      if (g.cells[v] == kWall) continue;
      const double nd = d + cost_of(g.cells[v]);
      if (nd < dist[v]) {
        dist[v] = nd;
        prev[v] = u;
        heap.push({nd, v});
        out.push_back({GridEvent::kFrontier, v, 0, std::nullopt});
      }
    }
  }
  out.push_back({GridEvent::kDone, -1, 0, std::nullopt});
  return out;
}

inline GridTrace path_trace(const std::string& algo, const Grid& g) {
  if (g.cols <= 0 || g.rows <= 0 || g.cells.size() != std::size_t(g.cols) * g.rows)
    throw std::invalid_argument("grid dimensions do not match the cell array");
  if (g.start < 0 || g.target < 0 || std::size_t(g.start) >= g.cells.size() || std::size_t(g.target) >= g.cells.size())
    throw std::invalid_argument("start/target outside the grid");
  if (algo == "bfs") return bfs_trace(g);
  if (algo == "dfs") return dfs_trace(g);
  if (algo == "dijkstra") return dijkstra_trace(g);
  throw std::invalid_argument("unknown pathfinding algorithm: " + algo);
}

// Total entry cost along a path (the start cell is not entered).
inline double path_cost(const Grid& g, const std::vector<int>& path) {
  double c = 0;
  for (std::size_t k = 1; k < path.size(); ++k) c += cost_of(g.cells[path[k]]);
  return c;
}

}  // namespace viz
