// Route planner tests: haversine correctness, A*/Dijkstra agreement and
// optimality, heuristic admissibility on the real road network, and the OSM
// parser on a fixture.
//
// The bundled Cologne network (data/cologne_center_road_network.json) makes
// the real-data tests offline and deterministic; if it is missing those tests
// skip rather than fail.
#include <gtest/gtest.h>

#include <cmath>
#include <filesystem>
#include <random>

#include "search.hpp"

using namespace route;

namespace {

const std::string kGraphPath = std::string(ROUTE_PROJECT_DIR) + "/data/cologne_center_road_network.json";

const RoadGraph* real_graph() {
  static const RoadGraph* g = [] () -> const RoadGraph* {
    if (!std::filesystem::exists(kGraphPath)) return nullptr;
    return new RoadGraph(load_graph(kGraphPath));
  }();
  return g;
}

#define REQUIRE_REAL_GRAPH(var)                                                         \
  const RoadGraph* var##_ptr = real_graph();                                            \
  if (!var##_ptr) GTEST_SKIP() << "bundled road network missing - run plan_route once"; \
  const RoadGraph& var = *var##_ptr

// Small synthetic road grid with known geometry (1 km blocks), near-real
// (Cologne-ish) coordinates so haversine is exercised.
//
//   0 --- 1 --- 2
//   |     |     |       every neighbouring pair is ~1000 m apart,
//   3 --- 4 --- 5       diagonals absent
//   |     |     |
//   6 --- 7 --- 8
struct HandGraph {
  RoadGraph g;
  int at[3][3];
};

HandGraph hand_graph() {
  const double lat0 = 50.94, lon0 = 6.95;
  const double dlat = 1000 / 111320.0;
  const double dlon = 1000 / (111320.0 * std::cos(lat0 * 3.14159265358979323846 / 180));
  HandGraph h;
  for (int r = 0; r < 3; ++r)
    for (int c = 0; c < 3; ++c)
      h.at[r][c] = h.g.add_node(std::to_string(r * 3 + c), {lat0 + r * dlat, lon0 + c * dlon});
  auto link = [&](int a, int b) {
    h.g.add_undirected(a, b, haversine_m(h.g.coords[a].lat, h.g.coords[a].lon, h.g.coords[b].lat, h.g.coords[b].lon));
  };
  for (int r = 0; r < 3; ++r)
    for (int c = 0; c < 3; ++c) {
      if (c + 1 < 3) link(h.at[r][c], h.at[r][c + 1]);
      if (r + 1 < 3) link(h.at[r][c], h.at[r + 1][c]);
    }
  return h;
}

double dist_m(const RoadGraph& g, int a, int b) {
  return haversine_m(g.coords[a].lat, g.coords[a].lon, g.coords[b].lat, g.coords[b].lon);
}

double edge_weight(const RoadGraph& g, int a, int b) {
  double best = std::numeric_limits<double>::infinity();
  for (const Arc& e : g.adj[a]) if (e.to == b) best = std::min(best, e.meters);
  return best;
}

}  // namespace

// --------------------------------------------------------------- haversine
TEST(Haversine, KnownDistances) {
  EXPECT_NEAR(haversine_m(0, 0, 0, 1), 111195, 500);    // 1 degree of longitude at the equator
  EXPECT_NEAR(haversine_m(50, 6, 51, 6), 111195, 500);  // 1 degree of latitude anywhere
  EXPECT_EQ(haversine_m(50.94, 6.95, 50.94, 6.95), 0.0);
}

TEST(Haversine, Symmetric) {
  EXPECT_EQ(haversine_m(50.94, 6.95, 51.0, 7.1), haversine_m(51.0, 7.1, 50.94, 6.95));
}

// -------------------------------------------------------------- hand graph
TEST(HandGraph, OptimalityAndAgreement) {
  HandGraph h = hand_graph();
  const int s = h.at[0][0], t = h.at[2][2];
  const SearchResult a = a_star(h.g, s, t), d = dijkstra(h.g, s, t);
  ASSERT_TRUE(a.cost && d.cost);
  EXPECT_NEAR(*a.cost, *d.cost, 1e-6);
  // No diagonals: any monotone corner-to-corner route is 2 north + 2 east
  // legs (~1000 m each). Sub-meter tolerance: legs at different latitudes
  // differ by fractions of a meter.
  const double north = dist_m(h.g, h.at[0][0], h.at[1][0]), east = dist_m(h.g, h.at[0][0], h.at[0][1]);
  EXPECT_NEAR(*a.cost, 2 * north + 2 * east, 2);
  EXPECT_EQ(a.path.front(), s);
  EXPECT_EQ(a.path.back(), t);
}

TEST(HandGraph, DetourAvoidsRemovedCenter) {
  HandGraph h = hand_graph();
  const int centre = h.at[1][1];
  for (auto& nbrs : h.g.adj)  // remove all edges touching (1,1)
    nbrs.erase(std::remove_if(nbrs.begin(), nbrs.end(), [&](const Arc& e) { return e.to == centre; }), nbrs.end());
  h.g.adj[centre].clear();
  const int s = h.at[0][0], t = h.at[2][2];
  const SearchResult a = a_star(h.g, s, t), d = dijkstra(h.g, s, t);
  ASSERT_TRUE(a.cost && d.cost);
  EXPECT_NEAR(*a.cost, *d.cost, 1e-6);
  EXPECT_GT(*a.cost, 3000);
  EXPECT_EQ(std::count(a.path.begin(), a.path.end(), centre), 0);
}

TEST(HandGraph, AStarExpandsLessOrEqual) {
  HandGraph h = hand_graph();
  EXPECT_LE(a_star(h.g, h.at[0][0], h.at[2][2]).expansions, dijkstra(h.g, h.at[0][0], h.at[2][2]).expansions);
}

TEST(HandGraph, HeuristicAdmissibleOnGrid) {
  HandGraph h = hand_graph();
  const int t = h.at[2][2];
  const auto d_to_t = shortest_distances(h.g, t);  // undirected: dist-from-t == dist-to-t
  for (int u = 0; u < h.g.num_nodes(); ++u)
    if (std::isfinite(d_to_t[u])) {
      EXPECT_LE(dist_m(h.g, u, t), d_to_t[u] + 1e-6);
    }
}

TEST(HandGraph, UnreachableTarget) {
  RoadGraph g;
  const int a = g.add_node("a", {50.0, 6.0}), b = g.add_node("b", {50.001, 6.0}), c = g.add_node("c", {50.002, 6.0});
  g.add_undirected(a, b, 111);
  const SearchResult r = a_star(g, a, c);
  EXPECT_FALSE(r.cost.has_value());
  EXPECT_TRUE(r.path.empty());
}

// ----------------------------------------------------------- real network
TEST(RealNetwork, AStarMatchesDijkstraCost) {
  REQUIRE_REAL_GRAPH(g);
  std::mt19937 rng(42);
  for (int i = 0; i < 10; ++i) {
    const int s = int(rng() % g.num_nodes()), t = int(rng() % g.num_nodes());
    if (s == t) continue;
    const SearchResult a = a_star(g, s, t), d = dijkstra(g, s, t);
    ASSERT_TRUE(a.cost && d.cost);
    EXPECT_NEAR(*a.cost, *d.cost, 1e-6);
    // the path is a real walk whose edge weights sum to the cost
    double total = 0;
    for (std::size_t k = 1; k < a.path.size(); ++k) total += edge_weight(g, a.path[k - 1], a.path[k]);
    EXPECT_NEAR(total, *a.cost, 1e-6);
  }
}

TEST(RealNetwork, HeuristicAdmissibleSampled) {
  REQUIRE_REAL_GRAPH(g);
  std::mt19937 rng(7);
  const int t = int(rng() % g.num_nodes());
  // Full SSSP from t; the graph is undirected, so dist-from-t equals dist-to-t.
  const auto dist = shortest_distances(g, t);
  for (int i = 0; i < 300; ++i) {
    const int u = int(rng() % g.num_nodes());
    EXPECT_LE(dist_m(g, u, t), dist[u] + 1e-6) << "heuristic overestimated at node " << g.ids[u];
  }
}

TEST(RealNetwork, AStarExpandsLessThanDijkstra) {
  REQUIRE_REAL_GRAPH(g);
  std::mt19937 rng(5);
  int wins = 0, pairs = 0;
  while (pairs < 15) {
    const int s = int(rng() % g.num_nodes()), t = int(rng() % g.num_nodes());
    if (s == t) continue;
    ++pairs;
    const int a = a_star(g, s, t).expansions, d = dijkstra(g, s, t).expansions;
    EXPECT_LE(a, d) << "with an admissible+consistent heuristic A* can only expand a subset";
    wins += a < d;
  }
  EXPECT_GE(wins, 10) << "heuristic should help on most real pairs";
}

TEST(RealNetwork, SnapToNearest) {
  REQUIRE_REAL_GRAPH(g);
  const double lat = 50.9413575, lon = 6.9584311;  // cathedral
  const auto [node, d] = nearest_node(g, lat, lon);
  EXPECT_LT(d, 120);  // the cathedral sits inside its own block
  for (int u = 0; u < g.num_nodes(); ++u)  // genuinely the closest of all nodes
    EXPECT_LE(d, haversine_m(lat, lon, g.coords[u].lat, g.coords[u].lon) + 1e-9);
  EXPECT_EQ(g.index.at(g.ids[node]), node);
}

TEST(RealNetwork, GraphIsSymmetricAndConnectedEnough) {
  REQUIRE_REAL_GRAPH(g);
  EXPECT_EQ(g.num_nodes(), 5458);
  for (int u = 0; u < g.num_nodes(); ++u)
    for (const Arc& e : g.adj[u]) EXPECT_LT(edge_weight(g, e.to, u), std::numeric_limits<double>::infinity());
  const auto d = shortest_distances(g, 0);  // pruned to the largest component: all reachable
  EXPECT_TRUE(std::all_of(d.begin(), d.end(), [](double x) { return std::isfinite(x); }));
}

TEST(RealNetwork, JsonRoundTrip) {
  REQUIRE_REAL_GRAPH(g);
  const RoadGraph back = graph_from_json(graph_to_json(g));
  EXPECT_EQ(back.ids, g.ids);
  EXPECT_EQ(back.num_edges(), g.num_edges());
}

// ------------------------------------------------------------------ parser
TEST(Parser, ParseFixture) {
  const Json fixture = Json::parse(R"({"elements": [
    {"type": "node", "id": 1, "lat": 50.940, "lon": 6.950},
    {"type": "node", "id": 2, "lat": 50.941, "lon": 6.950},
    {"type": "node", "id": 3, "lat": 50.941, "lon": 6.951},
    {"type": "node", "id": 4, "lat": 50.950, "lon": 6.960},
    {"type": "way", "id": 10, "tags": {"highway": "residential"}, "nodes": [1, 2, 3]},
    {"type": "way", "id": 11, "tags": {"highway": "motorway"}, "nodes": [1, 3]},
    {"type": "way", "id": 12, "tags": {"highway": "footway"}, "nodes": [2, 99]}
  ]})");
  const RoadGraph g = parse_osm(fixture);
  EXPECT_EQ((std::set<std::string>(g.ids.begin(), g.ids.end())), (std::set<std::string>{"1", "2", "3"}));  // orphan + missing dropped
  std::set<std::pair<std::string, std::string>> pairs;
  for (int u = 0; u < g.num_nodes(); ++u)
    for (const Arc& e : g.adj[u]) pairs.insert(std::minmax(g.ids[u], g.ids[e.to]));
  EXPECT_EQ(pairs, (std::set<std::pair<std::string, std::string>>{{"1", "2"}, {"2", "3"}}));  // motorway excluded
}

TEST(Parser, EdgeWeightsAreStraightLineLengths) {
  const Json fixture = Json::parse(R"({"elements": [
    {"type": "node", "id": 1, "lat": 50.0, "lon": 6.0},
    {"type": "node", "id": 2, "lat": 50.0, "lon": 6.01},
    {"type": "way", "id": 9, "tags": {"highway": "residential"}, "nodes": [1, 2]}
  ]})");
  const RoadGraph g = parse_osm(fixture);
  // 0.01 degrees of longitude at 50N ~ 111195 * cos(50 deg) * 0.01 ~ 715 m
  const double expected = 111195 * std::cos(50 * 3.14159265358979323846 / 180) * 0.01;
  ASSERT_EQ(g.adj[0].size(), 1u);
  EXPECT_NEAR(g.adj[0][0].meters, expected, 50);
}

TEST(Parser, PruneKeepsLargestComponent) {
  RoadGraph g;
  const int a = g.add_node("a", {50, 6}), b = g.add_node("b", {50.001, 6}), c = g.add_node("c", {50.002, 6}),
            d = g.add_node("d", {51, 7}), e = g.add_node("e", {51.001, 7});
  g.add_undirected(a, b, 1);
  g.add_undirected(b, c, 1);
  g.add_undirected(d, e, 1);
  const RoadGraph p = prune_to_largest_component(g);
  EXPECT_EQ(p.ids, (std::vector<std::string>{"a", "b", "c"}));
  EXPECT_EQ(p.num_edges(), 4u);
}

TEST(Parser, QueryNamesAllWalkableHighways) {
  const std::string q = build_query(50.9, 6.9, 51.0, 7.0);
  for (const auto& hw : kWalkableHighways) EXPECT_NE(q.find(hw), std::string::npos) << hw;
  EXPECT_NE(q.find("(50.900000,6.900000,51.000000,7.000000)"), std::string::npos);
}
