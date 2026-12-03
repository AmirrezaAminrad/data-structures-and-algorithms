// Levenshtein edit distance, computed four ways.
//
// The same recurrence, executed with four different evaluation strategies -
// this project exists to make their cost differences measurable:
//
//  1. naive      plain recursion, no cache. Exponential.
//  2. memoized   same recursion with a hash-map cache. O(m*n) time, O(m*n)
//                cache entries, plus an O(m+n) recursion stack.
//  3. tabulated  bottom-up over the full (m+1)x(n+1) matrix.
//  4. optimized  bottom-up keeping only two rows (row i depends only on row
//                i-1): O(min(m,n)) space.
//
// ed(i, j) = cost to transform a[:i] into b[:j]
//   ed(0, j) = j,  ed(i, 0) = i
//   ed(i, j) = ed(i-1, j-1)                                  if a[i-1] == b[j-1]
//            = 1 + min(ed(i-1,j-1) subst, ed(i-1,j) delete, ed(i,j-1) insert)
//
// Forcing the free diagonal when the last characters match is not an
// approximation: an exchange argument shows some optimal alignment always
// matches equal trailing characters.
//
// Strings are UTF-8; distances are measured in Unicode code points (invalid
// bytes decode as U+FFFD).
#pragma once
#include <algorithm>
#include <cstdint>
#include <stdexcept>
#include <string>
#include <string_view>
#include <unordered_map>
#include <utility>
#include <vector>

#include "utf8.hpp"

namespace ed {

// The naive recursion enumerates the Delannoy numbers D(m, n) of grid paths;
// D(n, n) grows like (3 + 2*sqrt(2))^n ~= 5.83^n. n = 12 is already ~260
// million calls, so longer inputs are refused rather than hanging.
inline constexpr std::size_t kNaiveMaxLen = 12;

using Text = std::u32string;
using dsa::decode_utf8;

// Uncached recursion: Theta(D(m, n)) calls ~ (3+2*sqrt(2))^n for m ~ n.
inline int naive(std::string_view sa, std::string_view sb) {
  const Text a = decode_utf8(sa), b = decode_utf8(sb);
  if (std::max(a.size(), b.size()) > kNaiveMaxLen)
    throw std::invalid_argument("naive() is Theta((3+2*sqrt2)^n) - inputs are capped at " +
                                std::to_string(kNaiveMaxLen) + " chars (got " +
                                std::to_string(std::max(a.size(), b.size())) +
                                "). Use memoized/tabulated/optimized.");
  auto rec = [&](auto&& self, std::size_t i, std::size_t j) -> int {
    if (i == 0) return int(j);
    if (j == 0) return int(i);
    if (a[i - 1] == b[j - 1]) return self(self, i - 1, j - 1);  // match: single free branch
    return 1 + std::min({self(self, i - 1, j - 1),   // substitute
                         self(self, i - 1, j),       // delete a[i-1]
                         self(self, i, j - 1)});     // insert b[j-1]
  };
  return rec(rec, a.size(), b.size());
}

// Top-down with a cache: each (i, j) pair computed once. O(m*n) time and
// cache size; O(m+n) stack depth (the first call descends to a boundary
// before anything is cached).
inline int memoized(std::string_view sa, std::string_view sb) {
  const Text a = decode_utf8(sa), b = decode_utf8(sb);
  std::unordered_map<std::uint64_t, int> cache;
  const std::uint64_t width = b.size() + 1;
  auto rec = [&](auto&& self, std::size_t i, std::size_t j) -> int {
    if (i == 0) return int(j);
    if (j == 0) return int(i);
    const std::uint64_t key = i * width + j;
    if (auto it = cache.find(key); it != cache.end()) return it->second;
    int v;
    if (a[i - 1] == b[j - 1]) v = self(self, i - 1, j - 1);
    else v = 1 + std::min({self(self, i - 1, j - 1), self(self, i - 1, j), self(self, i, j - 1)});
    cache.emplace(key, v);
    return v;
  };
  return rec(rec, a.size(), b.size());
}

// Bottom-up over the full (m+1)x(n+1) table: same O(m*n) as memoized but no
// recursion.
inline int tabulated(std::string_view sa, std::string_view sb) {
  const Text a = decode_utf8(sa), b = decode_utf8(sb);
  const std::size_t m = a.size(), n = b.size();
  std::vector<std::vector<int>> d(m + 1, std::vector<int>(n + 1, 0));
  for (std::size_t i = 0; i <= m; ++i) d[i][0] = int(i);
  for (std::size_t j = 0; j <= n; ++j) d[0][j] = int(j);
  for (std::size_t i = 1; i <= m; ++i) {
    const char32_t ai = a[i - 1];  // hoisted out of the inner loop
    auto& row = d[i];
    const auto& above = d[i - 1];
    for (std::size_t j = 1; j <= n; ++j)
      row[j] = ai == b[j - 1] ? above[j - 1] : 1 + std::min({above[j - 1], above[j], row[j - 1]});
  }
  return d[m][n];
}

// Bottom-up with two rows: row i only reads row i-1 and the cell to its left,
// so O(min(m,n)) auxiliary space. Swapping so `b` is the shorter string makes
// the rows as short as possible.
inline int optimized(std::string_view sa, std::string_view sb) {
  Text a = decode_utf8(sa), b = decode_utf8(sb);
  if (a.size() < b.size()) std::swap(a, b);
  const std::size_t m = a.size(), n = b.size();
  std::vector<int> prev(n + 1), cur(n + 1);
  for (std::size_t j = 0; j <= n; ++j) prev[j] = int(j);  // "" -> b[:j] = j inserts
  for (std::size_t i = 1; i <= m; ++i) {
    cur[0] = int(i);  // a[:i] -> "" = i deletes
    const char32_t ai = a[i - 1];
    for (std::size_t j = 1; j <= n; ++j)
      cur[j] = ai == b[j - 1] ? prev[j - 1] : 1 + std::min({prev[j - 1], prev[j], cur[j - 1]});
    std::swap(prev, cur);
  }
  return prev[n];
}

using Fn = int (*)(std::string_view, std::string_view);
struct Named { const char* name; Fn fn; };
inline constexpr Named kAll[] = {{"naive", naive}, {"memoized", memoized}, {"tabulated", tabulated},
                                 {"optimized", optimized}};

}  // namespace ed
