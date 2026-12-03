// Empirical validation of Bloom filter theory (all seeded):
//  1. FP rate vs bits-per-element against p = (1 - e^(-kn/m))^k at optimal k.
//  2. FP rate vs k at fixed fill: the theoretical optimum k* = (m/n) ln 2 is real.
//  3. Memory: Bloom filter vs std::unordered_set<std::string> for the same workload.
// Outputs results/fp_experiments.json, results/memory_table.md and two plots.
#include <cmath>
#include <cstdio>
#include <filesystem>
#include <fstream>
#include <random>
#include <string>
#include <unordered_set>
#include <vector>

#include <nlohmann/json.hpp>

#include "alloc_tracker.hpp"
#include "bloom_filter.hpp"
#include "plot.hpp"

using bloom::BloomFilter;
using nlohmann::json;

namespace {

std::vector<std::string> rand_strings(std::mt19937_64& rng, int n, int length = 16) {
  static const std::string alphabet =
      "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  std::vector<std::string> out;
  out.reserve(n);
  for (int i = 0; i < n; ++i) {
    std::string s;
    for (int c = 0; c < length; ++c) s += alphabet[rng() % alphabet.size()];
    out.push_back(std::move(s));
  }
  return out;
}

// Filter of exactly bits_per_element*n bits, n items inserted, FP rate over disjoint probes.
double measured_fp_rate(int n_items, int bits_per_element, int k, std::mt19937_64& rng,
                        int probes = 20000) {
  BloomFilter bf = BloomFilter::with_params(std::uint64_t(bits_per_element) * n_items, k);
  auto added_v = rand_strings(rng, n_items);
  std::unordered_set<std::string> added(added_v.begin(), added_v.end());
  for (const auto& s : added) bf.add(s);
  int fp = 0;
  for (const auto& s : rand_strings(rng, probes)) {
    if (added.count(s)) continue;
    fp += bf.contains(s);
  }
  return double(fp) / probes;
}

double theoretical_fp(double bits_per_element, int k) {
  return std::pow(1 - std::exp(-k / bits_per_element), k);
}

json experiment_fp_vs_bits(std::mt19937_64& rng) {
  const int n = 5000;
  json rows = json::array();
  for (int bpe : {2, 4, 6, 8, 10, 12, 16, 20}) {
    const int k = std::max(1, int(std::nearbyint(bpe * std::log(2.0))));
    const double emp = measured_fp_rate(n, bpe, k, rng), th = theoretical_fp(bpe, k);
    rows.push_back({{"bits_per_element", bpe}, {"k", k}, {"empirical", emp}, {"theoretical", th}});
    std::printf("  bits/elem %3d  k=%d  empirical %.4f  theory %.4f\n", bpe, k, emp, th);
  }
  return rows;
}

json experiment_fp_vs_k(std::mt19937_64& rng) {
  const int n = 5000, bpe = 10;  // k* = 10 ln 2 ~= 6.93 -> 7
  json rows = json::array();
  for (int k = 1; k <= 10; ++k) {
    const double emp = measured_fp_rate(n, bpe, k, rng), th = theoretical_fp(bpe, k);
    rows.push_back({{"k", k}, {"empirical", emp}, {"theoretical", th}});
    std::printf("  k=%-3d empirical %.4f  theory %.4f\n", k, emp, th);
  }
  std::printf("  (theoretical optimum k* = %d)\n", int(std::nearbyint(bpe * std::log(2.0))));
  return rows;
}

// Peak allocation of a sized filter vs a hash set holding the same n strings.
// The set must store the items themselves, the Bloom filter does not.
json experiment_memory(int n = 50000) {
  std::mt19937_64 rng(7);
  const auto items = rand_strings(rng, n);

  const std::size_t bloom_peak = dsa::alloc::peak_extra([&] {
    BloomFilter bf(n, 0.01);
    for (const auto& s : items) bf.add(s);
  });
  const std::size_t set_peak = dsa::alloc::peak_extra([&] {
    std::unordered_set<std::string> st;
    for (const auto& s : items) st.insert(s);
  });
  char buf[256];
  std::string table;
  std::snprintf(buf, sizeof buf, "| structure | peak memory for %d items | bytes/item |\n", n);
  table += buf;
  table += "|---|---|---|\n";
  std::snprintf(buf, sizeof buf, "| Bloom filter (p=1%%) | %.2f MiB | %.1f |\n", bloom_peak / 1048576.0,
                double(bloom_peak) / n);
  table += buf;
  std::snprintf(buf, sizeof buf, "| std::unordered_set<std::string> | %.2f MiB | %.1f |\n",
                set_peak / 1048576.0, double(set_peak) / n);
  table += buf;
  std::fputs(table.c_str(), stdout);
  return {{"n", n}, {"bloom_bytes", bloom_peak}, {"set_bytes", set_peak}, {"table", table}};
}

void write_plots(const json& fp_bits, const json& fp_k, const std::string& dir) {
  {
    dsa::Chart c;
    c.title = "Bloom filter: measured vs theoretical false-positive rate";
    c.xlabel = "bits per element (m/n)";
    c.ylabel = "false-positive rate";
    c.log_y = true;
    dsa::Series meas{"measured", {}, dsa::palette(0), 'o'};
    double lo = 1e9, hi = 0;
    for (const auto& r : fp_bits) {
      const double b = r["bits_per_element"], emp = r["empirical"];
      meas.pts.push_back({b, emp});
      lo = std::min(lo, b); hi = std::max(hi, b);
    }
    dsa::Series th{"theory (1-e^{-kn/m})^k", {}, dsa::palette(3), 0};
    for (double b = lo; b <= hi + 1e-9; b += 0.25)
      th.pts.push_back({b, theoretical_fp(b, std::max(1, int(std::nearbyint(b * std::log(2.0)))))});
    c.series = {meas, th};
    dsa::save_png(c, dir + "/bloom_fp_curve.png");
  }
  {
    dsa::Chart c;
    c.title = "Too few AND too many hashes hurt - k has a real optimum";
    c.xlabel = "number of hash functions k (at m/n = 10)";
    c.ylabel = "false-positive rate";
    dsa::Series meas{"measured", {}, dsa::palette(0), 'o'}, th{"theory", {}, dsa::palette(3), 0};
    double ymax = 0;
    for (const auto& r : fp_k) {
      const double k = r["k"], emp = r["empirical"], theo = r["theoretical"];
      meas.pts.push_back({k, emp});
      th.pts.push_back({k, theo});
      ymax = std::max({ymax, emp, theo});
    }
    const double kstar = std::nearbyint(10 * std::log(2.0));
    dsa::Series opt{"k* = (m/n)ln2 ~ 7", {{kstar, 0.0}, {kstar, ymax}}, 0x808080, 0};
    c.series = {meas, th, opt};
    dsa::save_png(c, dir + "/bloom_k_sweep.png");
  }
  std::puts("wrote plots");
}

}  // namespace

int main() {
  const std::string root = BLOOM_PROJECT_DIR;
  std::filesystem::create_directories(root + "/results");
  std::filesystem::create_directories(root + "/plots");
  std::mt19937_64 rng(42);

  std::puts("experiment 1: FP rate vs bits per element");
  const json fp_bits = experiment_fp_vs_bits(rng);
  std::puts("experiment 2: FP rate vs k (m/n = 10)");
  const json fp_k = experiment_fp_vs_k(rng);
  std::puts("experiment 3: memory");
  const json memory = experiment_memory();

  std::ofstream(root + "/results/fp_experiments.json")
      << json{{"fp_vs_bits", fp_bits}, {"fp_vs_k", fp_k}, {"memory", memory}}.dump(1) << "\n";
  std::ofstream(root + "/results/memory_table.md") << memory["table"].get<std::string>();
  write_plots(fp_bits, fp_k, root + "/plots");
}
