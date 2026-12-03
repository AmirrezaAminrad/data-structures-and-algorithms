// Huffman file compressor with canonical codes - library.
//
// File format (little-endian):
//   bytes 0-3    magic "DHUF"
//   byte  4      mode: 0 = stored raw, 1 = Huffman-coded
//   bytes 5-12   original length (unsigned 64-bit)
//   bytes 13-    payload: mode 1 -> 256 code-length bytes (one per byte value,
//                         0 = absent) + Huffman bitstream (final byte
//                         zero-padded; the decoder never reads padding
//                         because it counts decoded symbols)
//                         mode 0 -> the raw original bytes
//
// Why CANONICAL codes: instead of shipping the tree or a symbol->code table,
// only the 256 code LENGTHS are shipped and identical codes are rebuilt
// deterministically: symbols sorted by (length, value) get consecutively
// increasing binary numbers, widened by one bit whenever the length grows.
// Prefix-freedom follows from the Kraft construction.
//
// Single-symbol files get an explicit 1-bit code "0" (a lone leaf has a
// zero-length code, which would make the bitstream empty and ambiguous).
//
// "Stored" mode: when Huffman + header would not be smaller than the original
// the payload is stored raw - compression never silently balloons a file.
#pragma once
#include <algorithm>
#include <array>
#include <cstdint>
#include <functional>
#include <queue>
#include <stdexcept>
#include <string>
#include <tuple>
#include <utility>
#include <vector>

namespace huff {

using Bytes = std::vector<std::uint8_t>;
using Lengths = std::array<int, 256>;
using Codes = std::array<std::string, 256>;  // codes as "0"/"1" strings, lengths may exceed 64

inline constexpr char kMagic[4] = {'D', 'H', 'U', 'F'};
inline constexpr std::uint8_t kModeStored = 0;
inline constexpr std::uint8_t kModeHuffman = 1;
inline constexpr std::size_t kHeaderSize = 13;  // magic(4) + mode(1) + original length(8)

// Huffman code length per byte value (0 = never appears). The explicit
// tie-break counter makes the tree - and so the lengths - deterministic.
inline Lengths code_lengths(const std::array<std::uint64_t, 256>& freqs) {
  Lengths lengths{};
  struct Node { int left = -1, right = -1, sym = -1; };
  std::vector<Node> nodes;
  using Item = std::tuple<std::uint64_t, std::uint64_t, int>;  // (freq, counter, node)
  std::priority_queue<Item, std::vector<Item>, std::greater<>> heap;
  std::uint64_t count = 0;
  for (int sym = 0; sym < 256; ++sym)
    if (freqs[sym]) {
      nodes.push_back({-1, -1, sym});
      heap.push({freqs[sym], count++, int(nodes.size()) - 1});
    }
  if (heap.empty()) return lengths;
  if (heap.size() == 1) {  // degenerate: give the lone symbol a 1-bit code
    lengths[nodes[std::get<2>(heap.top())].sym] = 1;
    return lengths;
  }
  while (heap.size() > 1) {
    auto [f1, c1, n1] = heap.top(); heap.pop();
    auto [f2, c2, n2] = heap.top(); heap.pop();
    (void)c1; (void)c2;
    nodes.push_back({n1, n2, -1});
    heap.push({f1 + f2, count++, int(nodes.size()) - 1});
  }
  std::vector<std::pair<int, int>> stack = {{std::get<2>(heap.top()), 0}};
  while (!stack.empty()) {
    auto [n, depth] = stack.back(); stack.pop_back();
    if (nodes[n].sym >= 0) { lengths[nodes[n].sym] = depth; continue; }
    stack.push_back({nodes[n].left, depth + 1});
    stack.push_back({nodes[n].right, depth + 1});
  }
  return lengths;
}

// Deterministic prefix-free codes from lengths only. Throws if the lengths
// over-subscribe the code space (only possible for a corrupt header).
inline Codes canonical_codes(const Lengths& lengths) {
  Codes codes;
  std::vector<std::pair<int, int>> present;  // (length, symbol)
  for (int s = 0; s < 256; ++s)
    if (lengths[s] > 0) present.push_back({lengths[s], s});
  std::sort(present.begin(), present.end());
  if (present.empty()) return codes;
  std::string code(present[0].first, '0');
  for (std::size_t i = 0; i < present.size(); ++i) {
    const auto [len, sym] = present[i];
    if (i > 0) {
      // code += 1, then widen to the new length with zeros
      int k = int(code.size()) - 1;
      while (k >= 0 && code[k] == '1') code[k--] = '0';
      if (k < 0) throw std::invalid_argument("code lengths over-subscribe the code space");
      code[k] = '1';
      code.resize(len, '0');
    }
    codes[sym] = code;
  }
  return codes;
}

class BitWriter {
 public:
  void write_bits(const std::string& code) {
    for (char ch : code) {
      cur_ = std::uint8_t((cur_ << 1) | (ch == '1'));
      if (++n_ == 8) { buf_.push_back(cur_); cur_ = 0; n_ = 0; }
    }
  }
  Bytes finish() {
    if (n_) { buf_.push_back(std::uint8_t(cur_ << (8 - n_))); cur_ = 0; n_ = 0; }
    return std::move(buf_);
  }

 private:
  Bytes buf_;
  std::uint8_t cur_ = 0;
  int n_ = 0;
};

inline Bytes compress(const Bytes& data) {
  std::array<std::uint64_t, 256> freqs{};
  for (std::uint8_t b : data) ++freqs[b];
  const Lengths lengths = code_lengths(freqs);
  const Codes codes = canonical_codes(lengths);
  BitWriter writer;
  for (std::uint8_t b : data) writer.write_bits(codes[b]);
  const Bytes bitstream = writer.finish();

  // Exact size comparison: Huffman blob = header + 256 lengths + bitstream;
  // stored blob = header + raw. Prefer whichever is smaller.
  std::uint8_t mode = kModeHuffman;
  Bytes payload;
  if (kHeaderSize + 256 + bitstream.size() >= kHeaderSize + std::max<std::size_t>(data.size(), 1)) {
    mode = kModeStored;
    payload = data;
  } else {
    for (int l : lengths) payload.push_back(std::uint8_t(l));
    payload.insert(payload.end(), bitstream.begin(), bitstream.end());
  }
  Bytes out(kMagic, kMagic + 4);
  out.push_back(mode);
  for (int i = 0; i < 8; ++i) out.push_back(std::uint8_t(std::uint64_t(data.size()) >> (8 * i)));
  out.insert(out.end(), payload.begin(), payload.end());
  return out;
}

// Throws std::invalid_argument on a malformed or corrupt blob.
inline Bytes decompress(const Bytes& blob) {
  if (blob.size() < kHeaderSize || !std::equal(kMagic, kMagic + 4, blob.begin()))
    throw std::invalid_argument("not a DHUF file (bad magic or truncated header)");
  const std::uint8_t mode = blob[4];
  std::uint64_t original_len = 0;
  for (int i = 0; i < 8; ++i) original_len |= std::uint64_t(blob[5 + i]) << (8 * i);
  const auto payload = blob.begin() + kHeaderSize;
  const std::uint64_t payload_len = blob.size() - kHeaderSize;
  if (mode == kModeStored) {
    if (payload_len != original_len)
      throw std::invalid_argument("stored payload length mismatch (file corrupt)");
    return Bytes(payload, blob.end());
  }
  if (mode != kModeHuffman) throw std::invalid_argument("unknown mode byte " + std::to_string(mode));
  if (payload_len < 256) throw std::invalid_argument("truncated code-length table");

  Lengths lengths{};
  for (int i = 0; i < 256; ++i) lengths[i] = payload[i];
  const Codes codes = canonical_codes(lengths);

  // Binary decoding trie over the canonical codes.
  struct TrieNode { int child[2] = {-1, -1}; int sym = -1; };
  std::vector<TrieNode> trie(1);
  for (int s = 0; s < 256; ++s) {
    int cur = 0;
    for (char ch : codes[s]) {
      const int b = ch == '1';
      if (trie[cur].sym >= 0) throw std::invalid_argument("code table is not prefix-free");
      if (trie[cur].child[b] < 0) {
        trie[cur].child[b] = int(trie.size());
        trie.emplace_back();
      }
      cur = trie[cur].child[b];
    }
    if (!codes[s].empty()) trie[cur].sym = s;
  }

  const auto stream = payload + 256;
  const std::uint64_t total_bits = (payload_len - 256) * 8;
  std::uint64_t pos = 0;
  Bytes out;
  out.reserve(std::size_t(std::min<std::uint64_t>(original_len, 1ull << 32)));
  for (std::uint64_t i = 0; i < original_len; ++i) {
    int cur = 0;
    while (trie[cur].sym < 0) {
      if (pos >= total_bits) throw std::invalid_argument("bitstream exhausted or corrupt");
      const int bit = (stream[pos >> 3] >> (7 - (pos & 7))) & 1;
      ++pos;
      cur = trie[cur].child[bit];
      if (cur < 0) throw std::invalid_argument("bitstream corrupt (no code matched)");
    }
    out.push_back(std::uint8_t(trie[cur].sym));
  }
  return out;
}

// Compressed size per original size (1.0 = no gain, 0.5 = half).
inline double compression_ratio(const Bytes& original, const Bytes& compressed) {
  if (original.empty()) return 1.0;
  return double(compressed.size()) / double(original.size());
}

}  // namespace huff
