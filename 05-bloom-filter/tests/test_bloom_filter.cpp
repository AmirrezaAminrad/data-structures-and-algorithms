// Bloom filter tests. The headline invariant - zero false negatives - gets the
// heaviest hammering; the false-positive *rate* is checked against theory
// within generous statistical bounds on a fixed seed.
#include <gtest/gtest.h>

#include <cmath>
#include <random>
#include <set>
#include <string>

#include "bloom_filter.hpp"

using namespace bloom;

namespace {

std::set<std::string> rand_strings(std::mt19937_64& rng, int n, int length = 12) {
  static const std::string alphabet =
      "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  std::set<std::string> out;
  for (int i = 0; i < n; ++i) {
    std::string s;
    for (int c = 0; c < length; ++c) s += alphabet[rng() % alphabet.size()];
    out.insert(s);
  }
  return out;
}

std::set<std::string> minus(const std::set<std::string>& a, const std::set<std::string>& b) {
  std::set<std::string> out;
  for (const auto& s : a) if (!b.count(s)) out.insert(s);
  return out;
}

bool all_present(const BloomFilter& bf, const std::set<std::string>& items) {
  for (const auto& s : items) if (!bf.contains(s)) return false;
  return true;
}

double rate(const BloomFilter& bf, const std::set<std::string>& probes) {
  int fp = 0;
  for (const auto& s : probes) fp += bf.contains(s);
  return double(fp) / double(probes.size());
}

}  // namespace

TEST(Blake2b, MatchesReferenceDigests) {
  // Reference values from Python's hashlib.blake2b(digest_size=16).
  auto hex = [](std::string_view s) {
    static const char* d = "0123456789abcdef";
    std::string out;
    for (std::uint8_t b : blake2b_128(s)) { out += d[b >> 4]; out += d[b & 15]; }
    return out;
  };
  EXPECT_EQ(hex(""), "cae66941d9efbd404e4d88758ea67670");
  EXPECT_EQ(hex("abc"), "cf4ab791c62b8d2b2109c90275287816");
  EXPECT_EQ(hex(std::string(128, 'x')), "874acca82a22239ec64a3e70c3ae494e");  // exactly one block
  EXPECT_EQ(hex(std::string(129, 'y')), "1387a72eb29ba78bf6693c16ba54611b");  // block boundary + 1
  EXPECT_EQ(hex(std::string(300, 'z')), "90f395392ef0da9d747a1be6192437f0");
}

TEST(NoFalseNegatives, AllAddedItemsPresent) {
  std::mt19937_64 rng(1);
  BloomFilter bf(5000, 0.01);
  auto items = rand_strings(rng, 5000);
  for (const auto& s : items) bf.add(s);
  EXPECT_TRUE(all_present(bf, items));  // THE invariant
}

TEST(NoFalseNegatives, AcrossManySizesAndRates) {
  std::mt19937_64 rng(2);
  const std::pair<int, double> cases[] = {{1, 0.5}, {10, 0.1}, {100, 0.2}, {1000, 0.01}, {3000, 0.05}};
  for (auto [n, p] : cases) {
    BloomFilter bf(n, p);
    auto items = rand_strings(rng, n);
    for (const auto& s : items) bf.add(s);
    EXPECT_TRUE(all_present(bf, items)) << "false negative at n=" << n << ", p=" << p;
  }
}

TEST(NoFalseNegatives, BinaryItemsWithEmbeddedNulls) {
  BloomFilter bf(100, 0.05);
  const std::string items[] = {std::string("bi\0nary", 7), "", std::string(1, '\0'), "42", "3.14"};
  for (const auto& s : items) bf.add(s);
  for (const auto& s : items) EXPECT_TRUE(bf.contains(s));
}

TEST(FalsePositiveRate, NearTheory) {
  // 30k disjoint probes at p=0.01: sampling noise is ~0.0006, so leaving the
  // generous band [0.002, 0.03] would indicate a real bug.
  std::mt19937_64 rng(3);
  BloomFilter bf(5000, 0.01);
  auto added = rand_strings(rng, 5000);
  for (const auto& s : added) bf.add(s);
  auto probes = minus(rand_strings(rng, 30000), added);
  const double r = rate(bf, probes);
  EXPECT_GE(r, 0.002);
  EXPECT_LE(r, 0.03) << "FP rate far from theory 0.01";
}

TEST(FalsePositiveRate, EmptyFilterContainsNothing) {
  BloomFilter bf(100, 0.01);
  std::mt19937_64 rng(4);
  for (const auto& s : rand_strings(rng, 2000)) EXPECT_FALSE(bf.contains(s));
}

TEST(FalsePositiveRate, LowerTargetGivesLowerRate) {
  std::mt19937_64 rng(5);
  BloomFilter loose(2000, 0.1), tight(2000, 0.005);
  auto added = rand_strings(rng, 2000);
  for (const auto& s : added) { loose.add(s); tight.add(s); }
  auto probes = minus(rand_strings(rng, 20000), added);
  EXPECT_LT(rate(tight, probes), rate(loose, probes));
}

TEST(Sizing, FormulaMatchesDerivation) {
  const std::uint64_t n = 1000;
  const double p = 0.01;
  auto [m, k] = params_for(n, p);
  const double ln2 = std::log(2.0);
  const auto m_expected = std::uint64_t(std::ceil(-double(n) * std::log(p) / (ln2 * ln2)));
  EXPECT_EQ(m, m_expected);
  EXPECT_EQ(k, std::max(1, int(std::nearbyint(double(m_expected) / n * ln2))));
  EXPECT_EQ(m, 9586u);  // the classic n=1k, p=1% numbers
  EXPECT_EQ(k, 7);
}

TEST(Sizing, InvalidArgsThrow) {
  EXPECT_THROW(BloomFilter(0), std::invalid_argument);
  EXPECT_THROW(BloomFilter(100, 0), std::invalid_argument);
  EXPECT_THROW(BloomFilter(100, 1.0), std::invalid_argument);
}

TEST(Sizing, MatchesClaimedMemory) {
  // The space story: p=1% needs ~9.6 bits/item ~= 1.2 bytes/item.
  BloomFilter bf(100000, 0.01);
  EXPECT_EQ(bf.m(), 958506u);
  EXPECT_EQ(bf.bytes(), (958506u + 7) / 8);
  const double per_item = double(bf.bytes()) / 100000;
  EXPECT_GT(per_item, 1.1);
  EXPECT_LT(per_item, 1.3);
}

TEST(CardinalityAndUnion, SizeEstimateReasonable) {
  std::mt19937_64 rng(6);
  BloomFilter bf(10000, 0.01);
  for (const auto& s : rand_strings(rng, 10000)) bf.add(s);
  const double est = double(bf.size_estimate());
  EXPECT_GE(est, 8000);
  EXPECT_LE(est, 12000);
}

TEST(CardinalityAndUnion, UnionHasNoFalseNegatives) {
  std::mt19937_64 rng(8);
  auto a_items = rand_strings(rng, 2000), b_items = rand_strings(rng, 2000);
  BloomFilter a(2000, 0.01), b(2000, 0.01);
  for (const auto& s : a_items) a.add(s);
  for (const auto& s : b_items) b.add(s);
  BloomFilter u = a.union_with(b);
  EXPECT_TRUE(all_present(u, a_items));
  EXPECT_TRUE(all_present(u, b_items));
}

TEST(CardinalityAndUnion, UnionRequiresSameParams) {
  EXPECT_THROW(BloomFilter(100, 0.01).union_with(BloomFilter(200, 0.01)), std::invalid_argument);
}
