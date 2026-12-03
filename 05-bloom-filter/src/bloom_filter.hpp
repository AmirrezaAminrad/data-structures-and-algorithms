// Bloom filter - a space-efficient probabilistic set membership structure.
//
// Answers "have I possibly seen x?" with zero false negatives and a tunable
// false-positive rate. Items cannot be removed and are not stored.
//
// Sizing (see README): for m bits, k hashes, n items the FP rate is
//   p ~= (1 - e^(-kn/m))^k,  optimal k* = (m/n) ln 2,
//   m = -n ln p / (ln 2)^2  ~= 1.44 n log2(1/p).
//
// Hashing: enhanced double hashing from ONE blake2b-128 digest split into
// h1, h2:  h_i(x) = (h1 + i*h2) mod m, with h2 forced odd (Kirsch-Mitzenmacher).
// BLAKE2b is implemented below (unkeyed, 16-byte digest) so results match the
// original Python version bit for bit.
#pragma once
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <stdexcept>
#include <string_view>
#include <tuple>
#include <utility>
#include <vector>

namespace bloom {

// ---------------------------------------------------------------------------
// BLAKE2b (RFC 7693), unkeyed, 128-bit output.
inline std::array<std::uint8_t, 16> blake2b_128(std::string_view data) {
  static constexpr std::uint64_t IV[8] = {
      0x6a09e667f3bcc908ULL, 0xbb67ae8584caa73bULL, 0x3c6ef372fe94f82bULL, 0xa54ff53a5f1d36f1ULL,
      0x510e527fade682d1ULL, 0x9b05688c2b3e6c1fULL, 0x1f83d9abfb41bd6bULL, 0x5be0cd19137e2179ULL};
  static constexpr std::uint8_t SIGMA[10][16] = {
      {0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15},
      {14, 10, 4, 8, 9, 15, 13, 6, 1, 12, 0, 2, 11, 7, 5, 3},
      {11, 8, 12, 0, 5, 2, 15, 13, 10, 14, 3, 6, 7, 1, 9, 4},
      {7, 9, 3, 1, 13, 12, 11, 14, 2, 6, 5, 10, 4, 0, 15, 8},
      {9, 0, 5, 7, 2, 4, 10, 15, 14, 1, 11, 12, 6, 8, 3, 13},
      {2, 12, 6, 10, 0, 11, 8, 3, 4, 13, 7, 5, 15, 14, 1, 9},
      {12, 5, 1, 15, 14, 13, 4, 10, 0, 7, 6, 3, 9, 2, 8, 11},
      {13, 11, 7, 14, 12, 1, 3, 9, 5, 0, 15, 4, 8, 6, 2, 10},
      {6, 15, 14, 9, 11, 3, 0, 8, 12, 2, 13, 7, 1, 4, 10, 5},
      {10, 2, 8, 4, 7, 6, 1, 5, 15, 11, 9, 14, 3, 12, 13, 0}};
  auto rotr = [](std::uint64_t x, int n) { return (x >> n) | (x << (64 - n)); };

  std::uint64_t h[8];
  std::copy(IV, IV + 8, h);
  h[0] ^= 0x01010000ULL ^ 16ULL;  // fanout=1, depth=1, keylen=0, outlen=16

  auto compress = [&](const std::uint8_t* block, std::uint64_t t, bool last) {
    std::uint64_t m[16], v[16];
    for (int i = 0; i < 16; ++i) {  // little-endian words
      std::uint64_t w = 0;
      for (int b = 7; b >= 0; --b) w = (w << 8) | block[i * 8 + b];
      m[i] = w;
    }
    std::copy(h, h + 8, v);
    std::copy(IV, IV + 8, v + 8);
    v[12] ^= t;  // low 64 bits of the byte counter (high word is always 0 here)
    if (last) v[14] = ~v[14];
    auto G = [&](int a, int b, int c, int d, std::uint64_t x, std::uint64_t y) {
      v[a] = v[a] + v[b] + x; v[d] = rotr(v[d] ^ v[a], 32);
      v[c] = v[c] + v[d];     v[b] = rotr(v[b] ^ v[c], 24);
      v[a] = v[a] + v[b] + y; v[d] = rotr(v[d] ^ v[a], 16);
      v[c] = v[c] + v[d];     v[b] = rotr(v[b] ^ v[c], 63);
    };
    for (int r = 0; r < 12; ++r) {
      const std::uint8_t* s = SIGMA[r % 10];
      G(0, 4, 8, 12, m[s[0]], m[s[1]]);   G(1, 5, 9, 13, m[s[2]], m[s[3]]);
      G(2, 6, 10, 14, m[s[4]], m[s[5]]);  G(3, 7, 11, 15, m[s[6]], m[s[7]]);
      G(0, 5, 10, 15, m[s[8]], m[s[9]]);  G(1, 6, 11, 12, m[s[10]], m[s[11]]);
      G(2, 7, 8, 13, m[s[12]], m[s[13]]); G(3, 4, 9, 14, m[s[14]], m[s[15]]);
    }
    for (int i = 0; i < 8; ++i) h[i] ^= v[i] ^ v[i + 8];
  };

  const auto* p = reinterpret_cast<const std::uint8_t*>(data.data());
  std::size_t left = data.size(), done = 0;
  while (left > 128) {  // all but the final block (which may be full or empty)
    done += 128;
    compress(p + done - 128, done, false);
    left -= 128;
  }
  std::uint8_t last[128] = {};
  if (left) std::memcpy(last, p + done, left);
  compress(last, done + left, true);

  std::array<std::uint8_t, 16> out{};
  for (int i = 0; i < 16; ++i) out[i] = std::uint8_t(h[i / 8] >> (8 * (i % 8)));
  return out;
}

// ---------------------------------------------------------------------------
// (m bits, k hashes) achieving the target rate at the expected fill.
inline std::pair<std::uint64_t, int> params_for(std::uint64_t expected_items, double fp_rate) {
  if (expected_items == 0) throw std::invalid_argument("expected_items must be positive");
  if (!(fp_rate > 0.0 && fp_rate < 1.0))
    throw std::invalid_argument("false_positive_rate must be in (0, 1)");
  const double ln2 = std::log(2.0);
  const auto m = std::uint64_t(std::ceil(-double(expected_items) * std::log(fp_rate) / (ln2 * ln2)));
  const int k = std::max(1, int(std::nearbyint(double(m) / double(expected_items) * ln2)));
  return {m, k};
}

class BloomFilter {
 public:
  BloomFilter(std::uint64_t expected_items, double false_positive_rate = 0.01) {
    std::tie(m_, k_) = params_for(expected_items, false_positive_rate);
    bits_.assign((m_ + 7) / 8, 0);
  }

  // Explicit geometry, for experiments that sweep m and k directly.
  static BloomFilter with_params(std::uint64_t m, int k) {
    if (m == 0 || k < 1) throw std::invalid_argument("m and k must be positive");
    BloomFilter f;
    f.m_ = m;
    f.k_ = k;
    f.bits_.assign((m + 7) / 8, 0);
    return f;
  }

  void add(std::string_view item) {
    for_each_probe(item, [&](std::uint64_t pos) { set(pos); return true; });
    ++items_added_;
  }

  // All k bits set => *possibly* present; any bit clear => definitely absent.
  bool contains(std::string_view item) const {
    return for_each_probe(item, [&](std::uint64_t pos) { return get(pos); });
  }

  // Approximate item count: n ~= -(m/k) ln(fraction of bits clear).
  std::uint64_t size_estimate() const {
    if (items_added_ == 0) return 0;
    const double frac_clear = 1.0 - double(bits_set_) / double(m_);
    if (frac_clear <= 0) return items_added_;  // saturated; estimate undefined
    return std::uint64_t(std::nearbyint(-double(m_) / k_ * std::log(frac_clear)));
  }

  // Bitwise OR; only valid between same-(m, k) filters.
  BloomFilter union_with(const BloomFilter& other) const {
    if (m_ != other.m_ || k_ != other.k_)
      throw std::invalid_argument("union requires filters with identical m and k");
    BloomFilter out = *this;
    out.bits_set_ = 0;
    for (std::size_t i = 0; i < bits_.size(); ++i) {
      out.bits_[i] = bits_[i] | other.bits_[i];
      out.bits_set_ += std::uint64_t(__builtin_popcount(out.bits_[i]));
    }
    return out;  // items_added_ stays a lower bound of the true union size
  }

  std::uint64_t m() const { return m_; }
  int k() const { return k_; }
  std::uint64_t items_added() const { return items_added_; }
  std::uint64_t bits_set() const { return bits_set_; }
  std::size_t bytes() const { return bits_.size(); }

 private:
  BloomFilter() = default;

  template <class F>
  bool for_each_probe(std::string_view item, F&& f) const {
    const auto d = blake2b_128(item);
    std::uint64_t h1 = 0, h2 = 0;
    for (int i = 0; i < 8; ++i) { h1 = (h1 << 8) | d[i]; h2 = (h2 << 8) | d[8 + i]; }
    h2 |= 1;  // odd stride
    for (int i = 0; i < k_; ++i) {
      // (h1 + i*h2) mod m, computed in 128 bits to match arbitrary-precision arithmetic
      const unsigned __int128 x = (unsigned __int128)h1 + (unsigned __int128)i * h2;
      if (!f(std::uint64_t(x % m_))) return false;
    }
    return true;
  }
  bool get(std::uint64_t pos) const { return (bits_[pos >> 3] >> (pos & 7)) & 1; }
  void set(std::uint64_t pos) {
    std::uint8_t& byte = bits_[pos >> 3];
    const std::uint8_t mask = std::uint8_t(1u << (pos & 7));
    if (!(byte & mask)) { byte |= mask; ++bits_set_; }
  }

  std::uint64_t m_ = 0;
  int k_ = 0;
  std::vector<std::uint8_t> bits_;
  std::uint64_t items_added_ = 0, bits_set_ = 0;
};

}  // namespace bloom
