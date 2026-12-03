// Comparison harness: time and memory for the four implementations at
// increasing input sizes. The naive recursion is capped (see kNaiveMaxLen).
// Everything is deterministic (seeded strings).
//
// Outputs: results/comparison_results.json, results/comparison_table.md,
//          plots/edit_distance_scaling.png (log-log time vs n),
//          plots/edit_distance_memory.png  (peak auxiliary memory vs n)
#include <algorithm>
#include <cstdio>
#include <filesystem>
#include <fstream>
#include <map>
#include <optional>
#include <random>
#include <string>
#include <vector>

#include <nlohmann/json.hpp>

#include "alloc_tracker.hpp"
#include "edit_distance.hpp"
#include "plot.hpp"
#include "timing.hpp"

using namespace ed;

namespace {

struct Row { std::string impl; std::size_t n; double seconds; std::size_t peak_bytes; };

const std::size_t kNaiveSizes[] = {4, 6, 8, 10, 11, 12};
const std::size_t kMainSizes[] = {50, 100, 200, 400, 800, 1600};
const std::size_t kExtendedSizes[] = {50, 100, 200, 400, 800, 1600, 3200};  // tabulated/optimized go further cheaply
const std::string kAlphabet = "abcdefghijklmnopqrstuvwxyz";  // ~1/26 match rate: near worst-case branching

std::pair<std::string, std::string> make_strings(std::size_t n, unsigned seed) {
  std::mt19937 rng(seed);
  auto one = [&] {
    std::string s;
    for (std::size_t i = 0; i < n; ++i) s += kAlphabet[rng() % kAlphabet.size()];
    return s;
  };
  std::string a = one();
  return {a, one()};
}

template <std::size_t N>
std::vector<Row> measure(const Named& impl, const std::size_t (&sizes)[N], unsigned seed0) {
  std::vector<Row> rows;
  for (std::size_t n : sizes) {
    const auto [a, b] = make_strings(n, seed0 + unsigned(n));
    double best = 1e300, total = 0;
    for (int reps = 0; reps < 20 && (reps == 0 || total < 0.3); ++reps) {
      int sink = 0;
      const double dt = dsa::time_seconds([&] { sink = impl.fn(a, b); });
      if (sink < 0) std::puts("?");
      best = std::min(best, dt);
      total += dt;
    }
    const std::size_t peak = dsa::alloc::peak_extra([&] { impl.fn(a, b); });
    rows.push_back({impl.name, n, best, peak});
    std::printf("  %-10s n=%-5zu %12.3f ms   peak %8.0f KiB\n", impl.name, n, best * 1000, peak / 1024.0);
  }
  return rows;
}

}  // namespace

int main() {
  const std::string root = ED_PROJECT_DIR;
  std::vector<Row> rows;
  auto add = [&](std::vector<Row> r) { rows.insert(rows.end(), r.begin(), r.end()); };

  std::puts("naive recursion (exponential - small sizes only):");
  add(measure(kAll[0], kNaiveSizes, 10));
  std::printf("  measured growth factors:");
  for (std::size_t i = 1; i < rows.size(); ++i) std::printf(" %.2f", rows[i].seconds / rows[i - 1].seconds);
  std::puts("");
  std::puts("memoized:");
  add(measure(kAll[1], kMainSizes, 20));
  std::puts("tabulated:");
  add(measure(kAll[2], kExtendedSizes, 20));
  std::puts("optimized (two rows):");
  add(measure(kAll[3], kExtendedSizes, 20));

  std::filesystem::create_directories(root + "/results");
  nlohmann::json j = nlohmann::json::array();
  for (const Row& r : rows)
    j.push_back({{"impl", r.impl}, {"n", r.n}, {"seconds", r.seconds}, {"peak_bytes", r.peak_bytes}});
  std::ofstream(root + "/results/comparison_results.json") << j.dump(1) << "\n";

  // Table: one row per size, "-" where an implementation was capped.
  std::map<std::pair<std::string, std::size_t>, Row> by;
  std::vector<std::size_t> sizes;
  for (const Row& r : rows) {
    by[{r.impl, r.n}] = r;
    if (std::find(sizes.begin(), sizes.end(), r.n) == sizes.end()) sizes.push_back(r.n);
  }
  std::sort(sizes.begin(), sizes.end());
  std::string table =
      "| n | naive | memoized | tabulated | optimized | memo mem | tab mem | opt mem |\n"
      "|---|---|---|---|---|---|---|---|\n";
  for (std::size_t n : sizes) {
    std::string line = "| " + std::to_string(n) + " |", mem;
    for (const char* impl : {"naive", "memoized", "tabulated", "optimized"}) {
      auto it = by.find({impl, n});
      char buf[64];
      if (it == by.end()) {
        line += " - |";
        if (std::string(impl) != "naive") mem += " - |";
      } else {
        std::snprintf(buf, sizeof buf, " %.3f ms |", it->second.seconds * 1000);
        line += buf;
        if (std::string(impl) != "naive") {
          std::snprintf(buf, sizeof buf, " %.0f KiB |", it->second.peak_bytes / 1024.0);
          mem += buf;
        }
      }
    }
    table += line + mem + "\n";
  }
  std::ofstream(root + "/results/comparison_table.md") << table;

  const struct { const char* name; std::uint32_t color; char marker; } style[] = {
      {"naive", dsa::palette(3), 'o'}, {"memoized", dsa::palette(1), 's'},
      {"tabulated", dsa::palette(0), '^'}, {"optimized", dsa::palette(2), 'o'}};
  dsa::Chart t, m;
  t.title = "Edit distance: four evaluation strategies";
  t.xlabel = "string length n (both strings)";
  t.ylabel = "seconds (best of N)";
  t.log_x = t.log_y = true;
  m.title = "Memory: cache-of-entries vs table vs two rows";
  m.xlabel = "string length n (both strings)";
  m.ylabel = "peak extra memory (KiB)";
  m.log_x = m.log_y = true;
  for (const auto& st : style) {
    dsa::Series ts{st.name, {}, st.color, st.marker}, ms = ts;
    for (const Row& r : rows)
      if (r.impl == st.name) {
        ts.pts.push_back({double(r.n), r.seconds});
        if (r.peak_bytes > 0) ms.pts.push_back({double(r.n), r.peak_bytes / 1024.0});
      }
    t.series.push_back(ts);
    if (std::string(st.name) != "naive") m.series.push_back(ms);
  }
  dsa::save_png(t, root + "/plots/edit_distance_scaling.png");
  dsa::save_png(m, root + "/plots/edit_distance_memory.png");
  std::puts("wrote results/ and plots/");
}
