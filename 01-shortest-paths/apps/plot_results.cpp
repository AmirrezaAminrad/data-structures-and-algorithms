// Render empirical runtime vs graph size against theoretical Big-O curves.
//
// Reads results/benchmark_results.json and writes one log-log PNG per
// (family, task) panel into plots/. Each measured series gets a dashed
// theoretical curve anchored at its first measured point:
//     t_theory(size) = t_first * f(size) / f(size_first)
// so the plot compares *shape* (log-log slope), which is what Big-O predicts -
// absolute constants are machine/implementation dependent.
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <fstream>
#include <functional>
#include <map>
#include <string>
#include <vector>

#include <nlohmann/json.hpp>

#include "plot.hpp"

using nlohmann::json;

namespace {

double log2c(double x) { return std::log2(std::max(x, 2.0)); }

const std::map<std::string, std::function<double(double, double)>> kTheory = {
    // f(n, m) for one single-source run
    {"dijkstra", [](double n, double m) { return (n + m) * log2c(n); }},
    {"a*", [](double n, double m) { return (n + m) * log2c(n); }},
    {"bellman-ford", [](double n, double m) { return n * m; }},
    // f(n, m) for an all-pairs run (V single-source runs)
    {"johnsons", [](double n, double m) { return n * (n + m) * log2c(n); }},
    {"repeated-dijkstra", [](double n, double m) { return n * (n + m) * log2c(n); }},
    {"repeated-bf", [](double n, double m) { return n * n * m; }},
};

std::uint32_t color_of(const std::string& algo) {
  static const std::map<std::string, std::uint32_t> c = {
      {"dijkstra", dsa::palette(0)},  {"bellman-ford", dsa::palette(3)},      {"a*", dsa::palette(2)},
      {"johnsons", dsa::palette(4)},  {"repeated-dijkstra", dsa::palette(1)}, {"repeated-bf", dsa::palette(5)}};
  return c.at(algo);
}

struct Panel {
  std::string file, title, family, task;
  std::vector<std::string> series;
};

const std::vector<Panel> kPanels = {
    {"sparse_sssp", "Sparse random graphs (m = 4V) - single-source", "sparse", "sssp", {"dijkstra", "bellman-ford"}},
    {"dense_sssp", "Dense random graphs (m = Theta(V^2)) - single-source", "dense", "sssp", {"dijkstra", "bellman-ford"}},
    {"negative_sssp", "Negative-weight graphs (no neg. cycles) - single-source", "negative", "sssp", {"bellman-ford"}},
    {"grid_st", "Grid graphs - corner-to-corner (Dijkstra vs A*)", "grid", "s-t", {"dijkstra", "a*"}},
    {"allpairs_sparse", "Sparse graphs - all pairs (Johnson vs repeated Dijkstra)", "sparse", "all-pairs",
     {"johnsons", "repeated-dijkstra"}},
    {"negative_allpairs", "Negative-weight graphs - all pairs (Johnson vs repeated BF)", "negative", "all-pairs",
     {"johnsons", "repeated-bf"}},
};

void render_panel(const json& rows, const Panel& p, const std::string& dir) {
  dsa::Chart c;
  c.title = p.title;
  c.xlabel = "nodes V";
  c.ylabel = "wall-clock seconds (best of N)";
  c.log_x = c.log_y = true;
  for (const std::string& algo : p.series) {
    struct Pt { double n, t, m; };
    std::vector<Pt> pts;
    for (const auto& r : rows)
      if (r["family"] == p.family && r["task"] == p.task && r["algorithm"] == algo)
        pts.push_back({r["n"].get<double>(), r["seconds"].get<double>(), r["m"].get<double>()});
    if (pts.empty()) continue;
    std::sort(pts.begin(), pts.end(), [](const Pt& a, const Pt& b) { return a.n < b.n; });
    dsa::Series meas{algo + " (measured)", {}, color_of(algo), 'o'};
    dsa::Series th{algo + " O-theory (anchored)", {}, color_of(algo), 0, true};
    const auto& f = kTheory.at(algo);
    const double scale = std::max(pts[0].t, 1e-9) / f(pts[0].n, pts[0].m);
    for (const Pt& q : pts) {
      meas.pts.push_back({q.n, std::max(q.t, 1e-9)});
      th.pts.push_back({q.n, scale * f(q.n, q.m)});
    }
    c.series.push_back(meas);
    c.series.push_back(th);
  }
  const std::string out = dir + "/" + p.file + ".png";
  dsa::save_png(c, out);
  std::printf("wrote %s\n", out.c_str());
}

// Linear-scale companion: how much of the grid each s-t search settles.
void render_grid_expansions(const json& rows, const std::string& dir) {
  dsa::Chart c;
  c.title = "A* settles nearly the whole graph when the heuristic is loose";
  c.xlabel = "nodes V (k x k grid)";
  c.ylabel = "% of graph settled before target found";
  c.log_x = false;
  for (const std::string algo : {"dijkstra", "a*"}) {
    dsa::Series s{algo + " (settled, % of graph)", {}, color_of(algo), 'o'};
    std::vector<std::pair<double, double>> pts;
    for (const auto& r : rows)
      if (r["family"] == "grid" && r["task"] == "s-t" && r["algorithm"] == algo)
        pts.push_back({r["n"].get<double>(), 100.0 * r["nodes_settled"].get<double>() / r["n"].get<double>()});
    std::sort(pts.begin(), pts.end());
    s.pts = pts;
    c.series.push_back(s);
  }
  c.series.push_back({"", {{c.series[0].pts.front().first, 100}, {c.series[0].pts.back().first, 100}}, 0x808080, 0, true});
  const std::string out = dir + "/grid_expansions.png";
  dsa::save_png(c, out);
  std::printf("wrote %s\n", out.c_str());
}

}  // namespace

int main() {
  const std::string root = SP_PROJECT_DIR;
  std::ifstream in(root + "/results/benchmark_results.json");
  if (!in) {
    std::fprintf(stderr, "run sp_benchmark first (results/benchmark_results.json missing)\n");
    return 1;
  }
  const json rows = json::parse(in);
  for (const Panel& p : kPanels) render_panel(rows, p, root + "/plots");
  render_grid_expansions(rows, root + "/plots");
}
