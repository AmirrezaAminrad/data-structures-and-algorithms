// Benchmark driver: times every algorithm on every applicable graph family.
//
// Task definitions (kept explicit because they matter for fair comparison):
//  "sssp"      single-source to ALL nodes (Dijkstra, Bellman-Ford)
//  "s-t"       point-to-point (A*, and Dijkstra for comparison)
//  "all-pairs" every node as source (Johnson's, repeated Dijkstra/BF)
//
// Writes results/benchmark_results.json - one row per (family, algorithm,
// task, size) with wall-clock seconds (best of N) and the work counters.
// Caps on Bellman-Ford / all-pairs sizes are deliberate (their O(V*E) /
// O(V^2*E) cost would dominate the whole suite otherwise); see the README.
// Render the plots afterwards with sp_plot_results.
#include <cmath>
#include <cstdio>
#include <filesystem>
#include <fstream>
#include <functional>
#include <string>
#include <vector>

#include <nlohmann/json.hpp>

#include "algorithms.hpp"
#include "generators.hpp"
#include "timing.hpp"

using namespace sp;
using nlohmann::json;

namespace {

json g_rows = json::array();

// Best-of-N wall-clock timing: the minimum over repeats is the least noisy
// estimator (interference only ever adds time). Counters are deterministic
// for a fixed graph, so the last run's stats are valid.
void run_case(const std::string& family, const std::string& algorithm, const std::string& task, int n,
              std::size_t m, const std::function<Stats()>& fn) {
  const int max_reps = 5;
  const double min_total = 0.3;
  double best = 1e300, total = 0;
  int reps = 0;
  Stats st;
  while (reps < max_reps && (reps == 0 || total < min_total)) {
    const double dt = dsa::time_seconds([&] { st = fn(); });
    best = std::min(best, dt);
    total += dt;
    ++reps;
  }
  g_rows.push_back({{"family", family}, {"algorithm", algorithm}, {"task", task}, {"n", n}, {"m", m},
                    {"seconds", std::round(best * 1e9) / 1e9}, {"reps", reps},
                    {"heap_pops", st.heap_pops}, {"edge_relaxations", st.edge_relaxations},
                    {"nodes_settled", st.nodes_settled}});
  std::printf("  %-9s %-17s %-9s n=%-6d m=%-8zu %10.2f ms  (x%d)\n", family.c_str(), algorithm.c_str(),
              task.c_str(), n, m, best * 1000, reps);
}

// All-pairs by brute repetition - the baseline Johnson's is judged against.
std::function<Stats()> repeated(const Graph& g, bool dijkstra_inner) {
  return [&g, dijkstra_inner] {
    Stats total;
    for (int s = 0; s < g.num_nodes(); ++s)
      total.add(dijkstra_inner ? dijkstra(g, s).stats : bellman_ford(g, s).stats);
    return total;
  };
}

struct Options {
  bool sssp = true, bf = true, dij = true;
  bool st = false;
  int st_s = 0, st_t = 0;
  std::function<double(int)> astar;
  bool johnson = false, rep_dijkstra = false, rep_bf = false;
};

// Single-source runs start from the node with the most out-edges, so a random
// graph's unlucky isolated node 0 (e^-4 ~ 2% at average degree 4) cannot turn a
// benchmark into a no-op.
int pick_source(const Graph& g) {
  int best = 0;
  for (int u = 1; u < g.num_nodes(); ++u)
    if (g.out(u).size() > g.out(best).size()) best = u;
  return best;
}

void benchmark(const std::string& family, const Graph& g, const Options& o) {
  const int n = g.num_nodes();
  const std::size_t m = g.num_edges();
  const int src = pick_source(g);
  if (o.dij && o.sssp) run_case(family, "dijkstra", "sssp", n, m, [&] { return dijkstra(g, src).stats; });
  if (o.bf && o.sssp) run_case(family, "bellman-ford", "sssp", n, m, [&] { return bellman_ford(g, src).stats; });
  if (o.st) {
    run_case(family, "dijkstra", "s-t", n, m, [&] { return dijkstra(g, o.st_s, o.st_t).stats; });
    run_case(family, "a*", "s-t", n, m, [&] { return a_star(g, o.st_s, o.st_t, o.astar).stats; });
  }
  if (o.johnson) run_case(family, "johnsons", "all-pairs", n, m, [&] { return johnsons(g).stats; });
  if (o.rep_dijkstra) run_case(family, "repeated-dijkstra", "all-pairs", n, m, repeated(g, true));
  if (o.rep_bf) run_case(family, "repeated-bf", "all-pairs", n, m, repeated(g, false));
}

}  // namespace

int main() {
  std::puts("sparse graphs (m = 4V), single-source:");
  for (int n : {1000, 2000, 4000, 8000, 16000, 32000, 64000, 128000}) {
    Graph g = sparse_random(n, 4, 10, 1000 + n);
    Options o;
    o.bf = n <= 4000;  // Bellman-Ford's O(V*E) caps it here
    benchmark("sparse", g, o);
  }

  std::puts("all-pairs on sparse graphs (Johnson's vs repeated Dijkstra):");
  for (int n : {100, 200, 400, 800, 1600, 3200}) {
    Graph g = sparse_random(n, 4, 10, 1100 + n);
    Options o;
    o.sssp = false;
    // Repeated Dijkstra shares Johnson's O(V*E log V) on non-negative weights,
    // so both series run together; beyond n=1600 only Johnson's extends the curve.
    o.johnson = true;
    o.rep_dijkstra = n <= 1600;
    benchmark("sparse", g, o);
  }

  std::puts("dense graphs (p = 0.25, m = Theta(V^2)), single-source:");
  for (int n : {100, 200, 300, 400, 600, 800}) {
    Graph g = dense_random(n, 0.25, 10, 2000 + n);
    Options o;
    o.bf = n <= 600;  // O(V*E) ~ V^3 here
    benchmark("dense", g, o);
  }

  std::puts("negative-weight graphs (no negative cycles):");
  for (int n : {500, 1000, 2000, 4000, 8000}) {
    Graph g = negative_random(n, 3, 10, 8, 3000 + n);
    Options o;
    o.dij = false;  // Dijkstra is *incorrect* with negative weights
    o.bf = n <= 4000;
    benchmark("negative", g, o);
  }
  for (int n : {50, 100, 200, 400, 800}) {
    Graph g = negative_random(n, 3, 10, 8, 3100 + n);
    Options o;
    o.sssp = false;
    o.johnson = true;
    // repeated-bf is O(V^2*E) - the very cost Johnson's exists to avoid.
    o.rep_bf = n <= 400;
    benchmark("negative", g, o);
  }

  std::puts("grid graphs (k x k, A* vs Dijkstra point-to-point):");
  for (int k : {50, 100, 150, 200, 300, 400}) {
    Graph g = grid_graph(k, 4, 4000 + k);
    const int tgt = grid_id(k, k - 1, k - 1);
    Options o;
    o.sssp = false;
    o.st = true;
    o.st_s = 0;
    o.st_t = tgt;
    o.astar = euclidean_heuristic(g, tgt);
    benchmark("grid", g, o);
  }

  const std::string out_dir = std::string(SP_PROJECT_DIR) + "/results";
  std::filesystem::create_directories(out_dir);
  std::ofstream(out_dir + "/benchmark_results.json") << g_rows.dump(1) << "\n";
  std::printf("\n%zu measurements written to %s/benchmark_results.json\n", g_rows.size(), out_dir.c_str());
}
