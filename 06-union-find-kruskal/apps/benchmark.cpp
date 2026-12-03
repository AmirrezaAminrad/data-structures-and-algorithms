// Per-operation cost of the three union-find variants as n grows.
// The optimized structure's curve should be essentially flat (O(alpha(n))
// amortized); the naive variant's climbs as its trees degenerate to chains.
// Writes results/uf_scaling.json and plots/uf_scaling.png.
#include <cstdio>
#include <filesystem>
#include <fstream>
#include <random>
#include <string>

#include <nlohmann/json.hpp>

#include "plot.hpp"
#include "timing.hpp"
#include "union_find.hpp"

using namespace uf;

namespace {

struct Row {
  std::string variant;
  std::size_t n;
  double seconds, per_op_us;
  std::size_t components;
};

// n/2 random unions then n random connected() queries.
template <class UF>
Row workload(const std::string& name, std::size_t n, std::mt19937_64& rng) {
  UF d(n);
  const std::size_t unions = n / 2;
  auto rnd = [&] { return std::size_t(rng() % n); };
  std::size_t sink = 0;
  const double dt = dsa::time_seconds([&] {
    for (std::size_t i = 0; i < unions; ++i) d.unite(rnd(), rnd());
    for (std::size_t i = 0; i < n; ++i) sink += d.connected(rnd(), rnd());
  });
  if (sink == std::size_t(-1)) std::puts("");  // keep the loop observable
  return {name, n, dt, dt / double(unions + n) * 1e6, d.components()};
}

void print(const Row& r) {
  std::printf("  n=%10zu  %-28s %8.4f us/op  (%7.3f s total, %zu components left)\n", r.n,
              r.variant.c_str(), r.per_op_us, r.seconds, r.components);
}

}  // namespace

int main() {
  const std::string kUf = "UnionFind (compression+size)", kRank = "rank-only", kNaive = "naive";
  // The naive variant is capped: its O(n) worst-case find makes huge n unbearably slow.
  const std::size_t sizes[] = {10'000, 100'000, 1'000'000, 10'000'000};
  const std::size_t naive_cap = 100'000;
  std::mt19937_64 rng(12);
  std::vector<Row> rows;
  for (std::size_t n : sizes) {
    rows.push_back(workload<UnionFind>(kUf, n, rng));
    print(rows.back());
    rows.push_back(workload<RankOnlyUnionFind>(kRank, n, rng));
    print(rows.back());
    if (n <= naive_cap) {
      rows.push_back(workload<NaiveUnionFind>(kNaive, n, rng));
      print(rows.back());
    }
  }

  const std::string root = UF_PROJECT_DIR;
  nlohmann::json j = nlohmann::json::array();
  for (const Row& r : rows)
    j.push_back({{"variant", r.variant}, {"n", r.n}, {"seconds", r.seconds},
                 {"per_op_us", r.per_op_us}, {"components", r.components}});
  std::filesystem::create_directories(root + "/results");
  std::ofstream(root + "/results/uf_scaling.json") << j.dump(1) << "\n";

  dsa::Chart chart;
  chart.title = "Union-find: O(alpha(n)) is flat in practice; naive union climbs";
  chart.xlabel = "number of elements n";
  chart.ylabel = "us per operation (unions + queries)";
  chart.log_x = true;
  struct Look { const std::string& name; std::uint32_t color; char marker; };
  for (const Look& l : {Look{kUf, dsa::palette(2), 'o'}, Look{kRank, dsa::palette(1), 's'},
                        Look{kNaive, dsa::palette(3), '^'}}) {
    dsa::Series s;
    s.label = l.name; s.color = l.color; s.marker = l.marker;
    for (const Row& r : rows)
      if (r.variant == l.name) s.pts.push_back({double(r.n), r.per_op_us});
    chart.series.push_back(s);
  }
  dsa::save_png(chart, root + "/plots/uf_scaling.png");
  std::printf("wrote %s/results/uf_scaling.json\n", root.c_str());
}
