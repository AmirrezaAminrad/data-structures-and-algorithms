// Route planner CLI: A* with a haversine heuristic on the real road network,
// compared against plain Dijkstra on identical queries.
//
//   plan_route                                   # default Cologne demo route
//   plan_route --lat1 50.9431 --lon1 6.9598 --lat2 50.9378 --lon2 6.9633
//   plan_route --pairs 30                        # bigger A* vs Dijkstra batch
//
// Outputs (into outputs/): route_plot.png (offline plot of the network and the
// showcase route), plus the printed expansion comparison. The interactive map
// is in the webapp (webapp/, chapter 09), which reads the same data file.
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <filesystem>
#include <random>
#include <string>
#include <vector>

#include "plot.hpp"
#include "search.hpp"

using namespace route;

namespace {

// Central Cologne: cathedral, main station, old town, Rhine promenade.
struct Config {
  double min_lat = 50.9340, min_lon = 6.9480, max_lat = 50.9470, max_lon = 6.9680;
  double lat1 = 50.9431, lon1 = 6.9598;  // Cologne main station
  double lat2 = 50.9378, lon2 = 6.9633;  // Rhine promenade south of the cathedral
  std::string graph = std::string(ROUTE_PROJECT_DIR) + "/data/cologne_center_road_network.json";
  std::string out_dir = std::string(ROUTE_PROJECT_DIR) + "/outputs";
  int pairs = 20;
};

struct Comparison {
  SearchResult a, d;
};

Comparison compare(const RoadGraph& g, int s, int t) {
  Comparison c{a_star(g, s, t), dijkstra(g, s, t)};
  if (c.a.cost && c.d.cost && std::fabs(*c.a.cost - *c.d.cost) > 1e-6) {
    std::fprintf(stderr, "A* and Dijkstra must agree on optimal cost\n");
    std::exit(1);
  }
  return c;
}

// Offline plot: intersections as dots, route on top. Axes are meters east/north
// of the route's start (equirectangular projection), so shapes are honest.
void render_png(const RoadGraph& g, const std::vector<int>& path, double cost_m, const std::string& out_png) {
  const Coord o = g.coords[path.front()];
  const double kM = 111195.0, cs = std::cos(o.lat * 3.14159265358979323846 / 180);
  auto xy = [&](int u) { return std::pair<double, double>{(g.coords[u].lon - o.lon) * kM * cs, (g.coords[u].lat - o.lat) * kM}; };
  dsa::Chart c;
  c.title = "Route: " + std::to_string(path.size()) + " intersections, " + std::to_string(int(std::lround(cost_m))) + " m";
  c.xlabel = "meters east of start";
  c.ylabel = "meters north of start";
  dsa::Series net{"intersections", {}, 0xc8d4e8, 'o', false, false, 1};
  for (int u = 0; u < g.num_nodes(); ++u) net.pts.push_back(xy(u));
  dsa::Series route{"A* route", {}, 0xe74c3c, 'o', false, true, 3};
  for (int u : path) route.pts.push_back(xy(u));
  dsa::Series start{"start", {xy(path.front())}, 0x2ecc71, 'o', false, false, 7};
  dsa::Series dest{"destination", {xy(path.back())}, 0x111111, 'o', false, false, 7};
  c.series = {net, route, start, dest};
  double xmin = 1e300, xmax = -1e300, ymin = 1e300, ymax = -1e300;
  for (const auto& [x, y] : net.pts) { xmin = std::min(xmin, x); xmax = std::max(xmax, x); ymin = std::min(ymin, y); ymax = std::max(ymax, y); }
  // Size the image so one meter spans the same pixels in x and y.
  const int plot_h = 640, plot_w = std::clamp(int(plot_h * (xmax - xmin) / (ymax - ymin)), 300, 1400);
  dsa::save_png(c, out_png, plot_w + 135, plot_h + 120);
}

}  // namespace

int main(int argc, char** argv) {
  Config cfg;
  for (int i = 1; i < argc; ++i) {
    auto next = [&] { return i + 1 < argc ? argv[++i] : (std::fprintf(stderr, "missing value for %s\n", argv[i]), std::exit(2), nullptr); };
    const std::string a = argv[i];
    if (a == "--lat1") cfg.lat1 = std::atof(next());
    else if (a == "--lon1") cfg.lon1 = std::atof(next());
    else if (a == "--lat2") cfg.lat2 = std::atof(next());
    else if (a == "--lon2") cfg.lon2 = std::atof(next());
    else if (a == "--min-lat") cfg.min_lat = std::atof(next());
    else if (a == "--min-lon") cfg.min_lon = std::atof(next());
    else if (a == "--max-lat") cfg.max_lat = std::atof(next());
    else if (a == "--max-lon") cfg.max_lon = std::atof(next());
    else if (a == "--graph") cfg.graph = next();
    else if (a == "--pairs") cfg.pairs = std::atoi(next());
    else if (a == "--out-dir") cfg.out_dir = next();
    else { std::fprintf(stderr, "unknown option %s\n", a.c_str()); return 2; }
  }

  try {
    const RoadGraph g = load_or_fetch(cfg.graph, cfg.min_lat, cfg.min_lon, cfg.max_lat, cfg.max_lon);
    const auto [s, sd] = nearest_node(g, cfg.lat1, cfg.lon1);
    const auto [t, td] = nearest_node(g, cfg.lat2, cfg.lon2);
    std::printf("start snapped %.0f m, destination snapped %.0f m\n", sd, td);

    const Comparison res = compare(g, s, t);
    if (!res.a.cost) { std::puts("no route between those points"); return 1; }
    std::printf("\nshowcase route: %zu intersections\n", res.a.path.size());
    std::printf("  A*:       %.0f m  (%d nodes expanded)\n", *res.a.cost, res.a.expansions);
    std::printf("  Dijkstra: %.0f m  (%d nodes expanded)\n", *res.d.cost, res.d.expansions);

    // batch: the honest average over many random source/target queries
    std::mt19937 rng(3);
    std::vector<double> ratios;
    for (int i = 0; i < cfg.pairs; ++i) {
      const int a = int(rng() % g.num_nodes());
      int b = int(rng() % (g.num_nodes() - 1));
      if (b >= a) ++b;  // distinct pair
      const Comparison c = compare(g, a, b);
      if (c.a.cost) ratios.push_back(double(c.d.expansions) / c.a.expansions);
    }
    if (!ratios.empty()) {
      std::sort(ratios.begin(), ratios.end());
      std::printf("\n%zu random pairs: Dijkstra/A* expansions ratio median %.1fx, min %.1fx, max %.1fx\n",
                  ratios.size(), ratios[ratios.size() / 2], ratios.front(), ratios.back());
    }

    std::filesystem::create_directories(cfg.out_dir);
    render_png(g, res.a.path, *res.a.cost, cfg.out_dir + "/route_plot.png");
    std::printf("wrote %s/route_plot.png\n", cfg.out_dir.c_str());
  } catch (const std::exception& e) {
    std::fprintf(stderr, "error: %s\n", e.what());
    return 1;
  }
}
