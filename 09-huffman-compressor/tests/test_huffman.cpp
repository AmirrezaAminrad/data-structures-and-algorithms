// Huffman compressor tests: byte-for-byte round-trips, degenerate inputs,
// canonical-code properties, and real compression ratios on the bundled samples.
#include <gtest/gtest.h>

#include <cmath>
#include <cstdlib>
#include <filesystem>
#include <fstream>
#include <iterator>
#include <random>

#include "huffman.hpp"

using namespace huff;
namespace fs = std::filesystem;

namespace {

const fs::path kSamples = fs::path(HUFFMAN_PROJECT_DIR) / "samples";

Bytes read_file(const fs::path& p) {
  std::ifstream f(p, std::ios::binary);
  return Bytes(std::istreambuf_iterator<char>(f), std::istreambuf_iterator<char>());
}

Bytes bytes_of(const std::string& s) { return Bytes(s.begin(), s.end()); }

Bytes random_bytes(std::mt19937& rng, std::size_t n) {
  Bytes b(n);
  for (auto& x : b) x = std::uint8_t(rng());
  return b;
}

Bytes roundtrip_ok(const Bytes& data) {
  Bytes blob = compress(data);
  EXPECT_EQ(decompress(blob), data);
  return blob;
}

std::array<std::uint64_t, 256> freqs_of(std::mt19937& rng, int draws) {
  std::array<std::uint64_t, 256> f{};
  for (int i = 0; i < draws; ++i) ++f[rng() % 256];
  return f;
}

}  // namespace

TEST(RoundTrip, EmptyFile) { EXPECT_EQ(roundtrip_ok({})[4], 0); }  // stored: nothing to gain

TEST(RoundTrip, SingleByte) { EXPECT_EQ(roundtrip_ok(bytes_of("Q"))[4], 0); }

TEST(RoundTrip, AllSameBytes) {
  Bytes blob = roundtrip_ok(Bytes(1000, 0));
  // one distinct symbol: 1 bit/symbol => 125 bytes, plus header (13) + 256 lengths
  EXPECT_EQ(blob[4], 1);
  EXPECT_EQ(blob.size(), 13u + 256 + 125);
}

TEST(RoundTrip, TwoSymbols) { roundtrip_ok(bytes_of("aaaaaaaaaaaaaaaab")); }

TEST(RoundTrip, All256ByteValues) {
  Bytes d;
  for (int rep = 0; rep < 4; ++rep)
    for (int i = 0; i < 256; ++i) d.push_back(std::uint8_t(i));
  roundtrip_ok(d);
}

TEST(RoundTrip, RandomBinarySmallAndLarge) {
  std::mt19937 rng(1);
  for (std::size_t size : {1, 2, 3, 17, 1024, 65536}) roundtrip_ok(random_bytes(rng, size));
}

TEST(RoundTrip, SkewedDistribution) {
  // 90% 'e', rest spread: should compress hard
  std::mt19937 rng(2);
  Bytes data;
  for (int i = 0; i < 20000; ++i)
    data.push_back(rng() % 10 != 0 ? 101 : std::uint8_t(rng() % 256));
  EXPECT_LT(roundtrip_ok(data).size(), data.size() / 2);
}

TEST(RoundTrip, RealSamples) {
  int seen = 0;
  for (const auto& entry : fs::directory_iterator(kSamples)) {
    Bytes blob = roundtrip_ok(read_file(entry.path()));
    EXPECT_EQ(std::string(blob.begin(), blob.begin() + 4), "DHUF");
    ++seen;
  }
  EXPECT_GE(seen, 3);
}

TEST(CompressionRatios, EnglishTextShrinksSubstantially) {
  Bytes text = read_file(kSamples / "sample_text.md");
  double ratio = compression_ratio(text, compress(text));
  EXPECT_LT(ratio, 0.75) << "compression barely helped";
}

TEST(CompressionRatios, SourceCodeShrinks) {
  Bytes code = read_file(kSamples / "sample_code.py");
  EXPECT_LT(compression_ratio(code, compress(code)), 0.75);
}

TEST(CompressionRatios, IncompressibleInputFallsBackToStored) {
  std::mt19937 rng(3);
  Bytes data = random_bytes(rng, 2048);
  Bytes blob = compress(data);
  EXPECT_EQ(blob[4], 0);
  EXPECT_EQ(blob.size(), data.size() + 13);
}

TEST(CompressionRatios, RatioHelper) {
  EXPECT_EQ(compression_ratio({}, {}), 1.0);
  EXPECT_EQ(compression_ratio(Bytes(100), Bytes(50)), 0.5);
}

TEST(CanonicalCodes, PrefixFreeAndDeterministic) {
  std::mt19937 rng(4);
  Lengths lengths = code_lengths(freqs_of(rng, 500));
  Codes codes = canonical_codes(lengths);
  std::vector<std::string> used;
  for (const auto& c : codes) if (!c.empty()) used.push_back(c);
  std::sort(used.begin(), used.end());
  for (std::size_t i = 1; i < used.size(); ++i)
    EXPECT_NE(used[i].rfind(used[i - 1], 0), 0u) << used[i] << " starts with " << used[i - 1];
  EXPECT_EQ(canonical_codes(lengths), codes);
}

TEST(CanonicalCodes, KraftEquality) {
  // Optimal Huffman codes saturate the Kraft budget: sum 2^-len == 1.
  std::mt19937 rng(5);
  double total = 0;
  for (int l : code_lengths(freqs_of(rng, 300))) if (l > 0) total += std::ldexp(1.0, -l);
  EXPECT_NEAR(total, 1.0, 1e-12);
}

TEST(CanonicalCodes, SingleSymbolGetsLengthOne) {
  std::array<std::uint64_t, 256> f{};
  f[65] = 7;
  Lengths lengths = code_lengths(f);
  EXPECT_EQ(lengths[65], 1);
  EXPECT_EQ(canonical_codes(lengths)[65], "0");
}

TEST(CanonicalCodes, FrequentSymbolsGetShorterCodes) {
  std::array<std::uint64_t, 256> f{};
  f[97] = 1000; f[98] = 100; f[99] = 10; f[100] = 1;
  Lengths l = code_lengths(f);
  EXPECT_LE(l[97], l[98]);
  EXPECT_LE(l[98], l[99]);
  EXPECT_LE(l[99], l[100]);
}

TEST(Corruption, BadMagicRejected) {
  Bytes bad = bytes_of("NOPE");
  bad.resize(24);
  try {
    decompress(bad);
    FAIL() << "expected exception";
  } catch (const std::invalid_argument& e) {
    EXPECT_NE(std::string(e.what()).find("not a DHUF file"), std::string::npos);
  }
}

TEST(Corruption, TruncatedRejected) {
  Bytes blob = compress(read_file(kSamples / "sample_text.md"));
  ASSERT_EQ(blob[4], 1);
  blob.resize(blob.size() - 5);
  EXPECT_THROW(decompress(blob), std::invalid_argument);
}

TEST(Corruption, GarbageLengthTableRejected) {
  Bytes blob = compress(read_file(kSamples / "sample_text.md"));
  for (int i = 0; i < 256; ++i) blob[13 + i] = 1;  // 256 codes of length 1: over-subscribed
  EXPECT_THROW(decompress(blob), std::invalid_argument);
}

TEST(CLI, CompressDecompressRoundTrip) {
  const fs::path tmp = fs::temp_directory_path() / "huffman_cli_test";
  fs::create_directories(tmp);
  const fs::path src = kSamples / "sample_text.md", comp = tmp / "out.dhuf", back = tmp / "restored.bin";
  const std::string exe = HUFFMAN_CLI_PATH;
  // The extra outer quotes keep cmd.exe from stripping the first/last quote.
  auto run = [&](const char* verb, const fs::path& in, const fs::path& out) {
    return std::system(("\"\"" + exe + "\" " + verb + " \"" + in.string() + "\" \"" + out.string() + "\" > NUL 2>&1\"").c_str());
  };
  ASSERT_EQ(run("compress", src, comp), 0);
  ASSERT_EQ(run("decompress", comp, back), 0);
  EXPECT_EQ(read_file(back), read_file(src));
  EXPECT_LT(fs::file_size(comp), fs::file_size(src));
  fs::remove_all(tmp);
}
