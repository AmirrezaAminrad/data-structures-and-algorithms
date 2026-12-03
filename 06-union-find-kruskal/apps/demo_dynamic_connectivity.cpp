// Demo: dynamic (incremental) connectivity over a stream of edge additions.
// Replays a small road-network stream, then a random stream of 10,000 nodes to
// plot component-count decay. Outputs plots/dynamic_connectivity.png.
#include <cstdio>
#include <random>
#include <string>
#include <utility>
#include <vector>

#include "plot.hpp"
#include "union_find.hpp"

using namespace uf;

namespace {

// Districts 0..7: ring road + chords. Each pair: a road opens between u and v.
const std::vector<std::pair<int, int>> kRoadStream = {
    {0, 1}, {1, 2}, {2, 3}, {3, 4}, {4, 5}, {5, 6}, {6, 7}, {7, 0},  // ring
    {0, 2},  // chord: 0,1,2 now redundantly connected
    {4, 6},  // chord on the far side
    {0, 4},  // last link: the ring's two halves merge
};

void run_road_stream() {
  UnionFind d(8);
  std::puts("road network coming online (8 districts):");
  int i = 0;
  for (auto [u, v] : kRoadStream) {
    const bool merged = d.unite(u, v);
    std::printf("  road %2d: %d-%d   components: %zu   %s\n", ++i, u, v, d.components(),
                merged ? "merged two networks" : "already connected (redundant)");
  }
  std::printf("  all districts connected: %s (one component: %s)\n",
              d.connected(0, 7) ? "true" : "false", d.components() == 1 ? "true" : "false");
}

// Random edge stream; component count vs edges processed.
dsa::Series component_decay(std::size_t n = 10'000, unsigned seed = 5) {
  std::mt19937 rng(seed);
  UnionFind d(n);
  dsa::Series s;
  std::size_t added = 0;
  while (d.components() > 1 && added < 5 * n) {
    d.unite(rng() % n, rng() % n);
    ++added;
    if (added % 50 == 0) s.pts.push_back({double(added), double(d.components())});
  }
  std::printf("  random stream: %zu nodes needed %zu edges to reach one component\n", n, added);
  return s;
}

}  // namespace

int main() {
  run_road_stream();
  std::puts("\ncomponent decay over a random edge stream:");
  dsa::Chart chart;
  chart.title = "Dynamic connectivity: components collapse as edges arrive";
  chart.xlabel = "edges added";
  chart.ylabel = "connected components";
  dsa::Series s = component_decay();
  s.marker = 0;
  chart.series.push_back(s);
  const std::string out = std::string(UF_PROJECT_DIR) + "/plots/dynamic_connectivity.png";
  dsa::save_png(chart, out);
  std::printf("wrote %s\n", out.c_str());
}
