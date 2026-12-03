// Comparison harness: wall time and peak memory for the three strategies at
// increasing tower heights. Every strategy emits the same 2^n - 1 moves (the
// tests pin them move-for-move), so only the constant factor can differ.
//
// Outputs:
//  results/hanoi_timing.json, results/hanoi_timing_table.md,
//  plots/hanoi_scaling.png (time vs n with anchored 2^n references),
//  plots/hanoi_memory.png  (peak extra memory vs n)
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <filesystem>
#include <fstream>
#include <string>
#include <vector>

#include <nlohmann/json.hpp>

#include "alloc_tracker.hpp"
#include "hanoi.hpp"
#include "plot.hpp"
#include "timing.hpp"

using namespace hanoi;

namespace {

struct Row { std::string impl; int n; double seconds; std::size_t peak_bytes; };

const int kSizes[] = {10, 12, 14, 16, 18, 20};  // 20 sits at the kMaxN cap

double best_time(Solver fn, int n, int max_reps = 30, double min_total = 0.4) {
  double best = 1e300, total = 0;
  for (int reps = 0; reps < max_reps && (reps == 0 || total < min_total); ++reps) {
    std::size_t sink = 0;
    const double dt = dsa::time_seconds([&] { sink = fn(n, 0, 2, 1).size(); });
    if (sink == 0 && n > 0) std::puts("?");
    best = std::min(best, dt);
    total += dt;
  }
  return best;
}

std::size_t peak_memory(Solver fn, int n) {
  return dsa::alloc::peak_extra([&] { fn(n, 0, 2, 1); });
}

}  // namespace

int main() {
  const std::string root = HANOI_PROJECT_DIR;
  std::vector<Row> rows;
  for (const auto& s : kAll) {
    std::printf("%s:\n", s.name);
    std::vector<Row> mine;
    for (int n : kSizes) {
      if (s.fn(n, 0, 2, 1).size() != (std::size_t(1) << n) - 1) { std::puts("move count wrong!"); return 1; }
      Row r{s.name, n, best_time(s.fn, n), peak_memory(s.fn, n)};
      mine.push_back(r);
      std::printf("  n=%-3d %10.3f ms   peak %8.0f KiB\n", n, r.seconds * 1000, r.peak_bytes / 1024.0);
    }
    std::printf("  growth factors per 2-disk step:");
    for (std::size_t i = 1; i < mine.size(); ++i) std::printf(" %.2f", mine[i].seconds / mine[i - 1].seconds);
    std::puts("");
    rows.insert(rows.end(), mine.begin(), mine.end());
  }

  std::filesystem::create_directories(root + "/results");
  nlohmann::json j = nlohmann::json::array();
  for (const Row& r : rows)
    j.push_back({{"impl", r.impl}, {"n", r.n}, {"seconds", r.seconds}, {"peak_bytes", r.peak_bytes}});
  std::ofstream(root + "/results/hanoi_timing.json") << j.dump(1) << "\n";

  // Markdown table: one row per size, memory columns after the timing columns.
  std::string table = "| n |";
  for (const auto& s : kAll) table += std::string(" ") + s.name + " |";
  for (const auto& s : kAll) table += std::string(" ") + s.name + " mem |";
  table += "\n|";
  for (int i = 0; i < 1 + 2 * 3; ++i) table += "---|";
  table += "\n";
  for (int n : kSizes) {
    std::string line = "| " + std::to_string(n) + " |", mem;
    for (const auto& s : kAll)
      for (const Row& r : rows)
        if (r.impl == s.name && r.n == n) {
          char buf[64];
          std::snprintf(buf, sizeof buf, " %.3f ms |", r.seconds * 1000);
          line += buf;
          std::snprintf(buf, sizeof buf, " %.0f KiB |", r.peak_bytes / 1024.0);
          mem += buf;
        }
    table += line + mem + "\n";
  }
  std::ofstream(root + "/results/hanoi_timing_table.md") << table;

  const std::pair<const char*, std::uint32_t> style[] = {
      {"recursive", dsa::palette(3)}, {"iterative_stack", dsa::palette(1)}, {"binary", dsa::palette(0)}};
  const char markers[] = {'o', 's', '^'};
  dsa::Chart t, m;
  t.title = "Tower of Hanoi: three strategies, one 2^n-1 sequence (dotted = c*(2^n-1))";
  t.xlabel = "tower height n";
  t.ylabel = "seconds (best of N)";
  t.log_y = true;
  m.title = "Memory: the 2^n-1 pair move list dominates every strategy";
  m.xlabel = "tower height n";
  m.ylabel = "peak extra memory (KiB)";
  m.log_y = true;
  for (int i = 0; i < 3; ++i) {
    dsa::Series ts{style[i].first, {}, style[i].second, markers[i]}, ms = ts, anchor;
    anchor.color = style[i].second;
    anchor.marker = 0;
    double c = 0;
    for (const Row& r : rows)
      if (r.impl == style[i].first) {
        ts.pts.push_back({double(r.n), r.seconds});
        ms.pts.push_back({double(r.n), r.peak_bytes / 1024.0});
        if (c == 0) c = r.seconds / (std::pow(2.0, r.n) - 1);
        anchor.pts.push_back({double(r.n), c * (std::pow(2.0, r.n) - 1)});
      }
    t.series.push_back(ts);
    t.series.push_back(anchor);
    m.series.push_back(ms);
  }
  dsa::save_png(t, root + "/plots/hanoi_scaling.png");
  dsa::save_png(m, root + "/plots/hanoi_memory.png");
  std::puts("wrote results/ and plots/");
}
