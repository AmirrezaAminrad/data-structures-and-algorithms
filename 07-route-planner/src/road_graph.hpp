// Real road-network graph from OpenStreetMap: Overpass fetch (through the
// system `curl`; no HTTP library dependency), parsing into an undirected
// pedestrian graph, largest-component pruning, nearest-node snapping, and a
// JSON cache so everything downstream (routes, tests) runs offline.
//
// Why pedestrian routing: walkability makes 'oneway' irrelevant, so every way
// becomes two directed edges and the graph is honestly undirected - which
// keeps the A*/Dijkstra comparison clean. Edge weights are haversine lengths
// of the OSM segments in meters.
#pragma once
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <filesystem>
#include <fstream>
#include <limits>
#include <set>
#include <stdexcept>
#include <string>
#include <unordered_map>
#include <utility>
#include <vector>

#include <nlohmann/json.hpp>

namespace route {

using Json = nlohmann::ordered_json;  // keeps the file's node order stable

inline const char* kOverpassUrl = "https://overpass-api.de/api/interpreter";
inline const char* kUserAgent = "dsa-portfolio-route-planner/1.0 (educational course project)";

// Street types that make sense to walk on; primary/secondary included so the
// network is connected, footway/path/steps so it is pedestrian-realistic.
inline const std::set<std::string> kWalkableHighways = {
    "primary", "primary_link", "secondary", "secondary_link", "tertiary", "tertiary_link",
    "unclassified", "residential", "living_street", "pedestrian", "footway", "path", "steps", "track"};

// Great-circle distance in meters: both the edge weight (between adjacent
// intersections) and the A* heuristic - admissible because no road between two
// points can be shorter than the straight line, and consistent for the same
// reason (triangle inequality).
inline double haversine_m(double lat1, double lon1, double lat2, double lon2) {
  const double r = 6371000.0, rad = 3.14159265358979323846 / 180.0;
  const double p1 = lat1 * rad, p2 = lat2 * rad, dp = p2 - p1, dl = (lon2 - lon1) * rad;
  const double a = std::pow(std::sin(dp / 2), 2) + std::cos(p1) * std::cos(p2) * std::pow(std::sin(dl / 2), 2);
  return 2 * r * std::asin(std::sqrt(a));
}

struct Coord { double lat, lon; };
struct Arc { int to; double meters; };

// Nodes are dense indices; `ids` keeps the original OSM id strings.
struct RoadGraph {
  std::vector<std::string> ids;
  std::vector<Coord> coords;
  std::vector<std::vector<Arc>> adj;
  std::unordered_map<std::string, int> index;

  int num_nodes() const { return int(ids.size()); }
  std::size_t num_edges() const {
    std::size_t m = 0;
    for (const auto& a : adj) m += a.size();
    return m;
  }
  int add_node(const std::string& id, Coord c) {
    if (auto it = index.find(id); it != index.end()) return it->second;
    const int i = num_nodes();
    ids.push_back(id);
    coords.push_back(c);
    adj.emplace_back();
    index.emplace(id, i);
    return i;
  }
  void add_undirected(int a, int b, double w) {
    adj[a].push_back({b, w});
    adj[b].push_back({a, w});
  }
};

// Overpass QL for walkable ways in a bounding box, including the ways' nodes.
inline std::string build_query(double min_lat, double min_lon, double max_lat, double max_lon) {
  std::string hw;
  for (const auto& h : kWalkableHighways) hw += (hw.empty() ? "" : "|") + h;
  char box[128];
  std::snprintf(box, sizeof box, "(%.6f,%.6f,%.6f,%.6f)", min_lat, min_lon, max_lat, max_lon);
  return "[out:json][timeout:60];way[\"highway\"~\"^(" + hw + ")$\"]" + box + ";(._;>;);out body;";
}

// Query Overpass for the bbox and return the raw elements JSON. Shells out to
// `curl` (present on Windows 10+, macOS and Linux). Overpass rejects requests
// without a User-Agent (HTTP 406).
inline Json fetch_osm(double min_lat, double min_lon, double max_lat, double max_lon) {
  namespace fs = std::filesystem;
  const fs::path tmp = fs::temp_directory_path();
  const fs::path qfile = tmp / "dsa_overpass_query.txt", ofile = tmp / "dsa_overpass_response.json";
  std::ofstream(qfile) << build_query(min_lat, min_lon, max_lat, max_lon);
  const std::string cmd = std::string("curl -sS -f -G --max-time 90 -A \"") + kUserAgent +
                          "\" --data-urlencode \"data@" + qfile.string() + "\" \"" + kOverpassUrl +
                          "\" -o \"" + ofile.string() + "\"";
  const int rc = std::system(("\"" + cmd + "\"").c_str());
  if (rc != 0) throw std::runtime_error("Overpass download failed (curl exit code " + std::to_string(rc) + ")");
  std::ifstream in(ofile);
  Json j = Json::parse(in);
  fs::remove(qfile);
  fs::remove(ofile);
  return j;
}

// Overpass elements JSON -> graph. Each way contributes its consecutive node
// pairs as undirected edges. Nodes without edges (parking aisles cut by the
// bbox, etc.) are dropped. Duplicate edges (two ways sharing a segment) are
// kept - harmless for routing.
inline RoadGraph parse_osm(const Json& elements) {
  std::unordered_map<long long, Coord> nodes;
  std::vector<long long> node_order;
  const Json empty = Json::array();
  const Json& els = elements.contains("elements") ? elements["elements"] : empty;
  for (const auto& el : els)
    if (el.value("type", "") == "node") {
      const long long id = el["id"];
      if (!nodes.count(id)) node_order.push_back(id);
      nodes[id] = {el["lat"], el["lon"]};
    }

  struct Seg { long long a, b; double w; };
  std::vector<Seg> segs;
  for (const auto& el : els) {
    if (el.value("type", "") != "way") continue;
    const std::string hw = el.contains("tags") ? el["tags"].value("highway", "") : "";
    if (!kWalkableHighways.count(hw)) continue;
    if (!el.contains("nodes")) continue;
    const auto& refs = el["nodes"];
    for (std::size_t i = 1; i < refs.size(); ++i) {
      const long long a = refs[i - 1], b = refs[i];
      auto ia = nodes.find(a), ib = nodes.find(b);
      if (ia == nodes.end() || ib == nodes.end()) continue;  // geometry truncated at bbox edge
      const double w = haversine_m(ia->second.lat, ia->second.lon, ib->second.lat, ib->second.lon);
      if (w == 0) continue;  // duplicated node refs in the way
      segs.push_back({a, b, w});
    }
  }
  std::set<long long> touched;
  for (const Seg& s : segs) { touched.insert(s.a); touched.insert(s.b); }

  RoadGraph g;
  for (long long id : node_order)
    if (touched.count(id)) g.add_node(std::to_string(id), nodes[id]);
  for (const Seg& s : segs) g.add_undirected(g.index[std::to_string(s.a)], g.index[std::to_string(s.b)], s.w);
  return g;
}

// Keep only the largest connected component. A raw Overpass extract always
// contains disconnected scraps (park footpaths, platform edges cut by the
// bbox); routing engines drop them because a query between components has no
// answer. Documented and visible in the node counts.
inline RoadGraph prune_to_largest_component(const RoadGraph& g) {
  const int n = g.num_nodes();
  std::vector<char> seen(n, 0);
  std::vector<int> best;
  for (int start = 0; start < n; ++start) {
    if (seen[start]) continue;
    std::vector<int> comp, stack = {start};
    seen[start] = 1;
    while (!stack.empty()) {
      const int u = stack.back();
      stack.pop_back();
      comp.push_back(u);
      for (const Arc& a : g.adj[u])
        if (!seen[a.to]) { seen[a.to] = 1; stack.push_back(a.to); }
    }
    if (comp.size() > best.size()) best = std::move(comp);
  }
  std::sort(best.begin(), best.end());
  std::vector<int> remap(n, -1);
  RoadGraph out;
  for (int u : best) remap[u] = out.add_node(g.ids[u], g.coords[u]);
  for (int u : best)
    for (const Arc& a : g.adj[u]) out.adj[remap[u]].push_back({remap[a.to], a.meters});
  return out;
}

// {"nodes": {id: [lat, lon]}, "adj": {id: [[id, meters], ...]}}
inline RoadGraph graph_from_json(const Json& j) {
  RoadGraph g;
  for (const auto& [id, c] : j["nodes"].items()) g.add_node(id, {c[0], c[1]});
  for (const auto& [id, nbrs] : j["adj"].items()) {
    const int u = g.index.at(id);
    for (const auto& e : nbrs) g.adj[u].push_back({g.index.at(e[0].get<std::string>()), e[1]});
  }
  return g;
}

inline Json graph_to_json(const RoadGraph& g) {
  Json nodes = Json::object(), adj = Json::object();
  for (int u = 0; u < g.num_nodes(); ++u) {
    nodes[g.ids[u]] = Json::array({g.coords[u].lat, g.coords[u].lon});
    Json nbrs = Json::array();
    for (const Arc& a : g.adj[u]) nbrs.push_back(Json::array({g.ids[a.to], a.meters}));
    adj[g.ids[u]] = nbrs;
  }
  return Json{{"nodes", nodes}, {"adj", adj}};
}

inline RoadGraph load_graph(const std::string& path) {
  std::ifstream in(path);
  if (!in) throw std::runtime_error("cannot open " + path);
  return graph_from_json(Json::parse(in));
}

inline void save_graph(const RoadGraph& g, const std::string& path) {
  std::filesystem::create_directories(std::filesystem::absolute(path).parent_path());
  std::ofstream(path) << graph_to_json(g).dump();
}

inline RoadGraph load_or_fetch(const std::string& path, double min_lat, double min_lon, double max_lat,
                               double max_lon) {
  if (std::filesystem::exists(path)) {
    std::printf("using cached road network: %s\n", path.c_str());
    return load_graph(path);
  }
  std::printf("downloading road network for bbox (%g,%g,%g,%g) from Overpass ...\n", min_lat, min_lon, max_lat,
              max_lon);
  RoadGraph g = prune_to_largest_component(parse_osm(fetch_osm(min_lat, min_lon, max_lat, max_lon)));
  std::printf("  %d intersections (largest component), %zu directed edges -> %s\n", g.num_nodes(), g.num_edges(),
              path.c_str());
  save_graph(g, path);
  return g;
}

// Snap a coordinate to the closest intersection (straight-line scan; fine for
// a one-off route query on a bbox-sized graph). Returns {node index, meters}.
inline std::pair<int, double> nearest_node(const RoadGraph& g, double lat, double lon) {
  int best = -1;
  double best_d = std::numeric_limits<double>::infinity();
  for (int u = 0; u < g.num_nodes(); ++u) {
    const double d = haversine_m(lat, lon, g.coords[u].lat, g.coords[u].lon);
    if (d < best_d) { best = u; best_d = d; }
  }
  return {best, best_d};
}

}  // namespace route
