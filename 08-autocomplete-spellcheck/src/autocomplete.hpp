// Trie-based prefix autocomplete (top-k by frequency) plus Levenshtein
// "did you mean" corrections over a frequency-ordered word list.
//
// Trie: children keyed by UTF-8 bytes, terminal nodes carry a frequency
// `rank` (lower = more frequent). insert/lookup O(L); collecting a subtree is
// O(subtree); top-k = collect + sort by rank, O(matches log matches).
//
// Spell-check: bounded Levenshtein with two prunes - (1) a length filter
// (|len(a) - len(b)| > maxD => skip before any DP) and (2) early abandon (stop
// once a whole DP row's minimum exceeds maxD: the final distance can never
// decrease again) - which is what makes scanning 10k words take ~2 ms.
//
// Ranking: corrections are ranked by FREQUENCY, tie-broken by distance - the
// reverse of the textbook (distance, frequency). "teh" is 2 edits from "the"
// (rank 0) but 1 edit from tech/tel/ten, so distance-first ordering buries the
// intended word behind rare neighbours; over a common-words list the most
// frequent near-miss is almost always what the typist meant. Distance stays as
// a hard filter (<= maxDistance edits).
#pragma once
#include <algorithm>
#include <cctype>
#include <cstdlib>
#include <map>
#include <memory>
#include <string>
#include <string_view>
#include <utility>
#include <vector>

#include "utf8.hpp"

namespace ac {

class Trie {
 public:
  struct Node {
    std::map<unsigned char, std::unique_ptr<Node>> children;
    int rank = -1;  // >= 0 <=> a word ends here
  };

  void insert(std::string_view word, int rank) {
    Node* node = &root_;
    for (unsigned char ch : word) {
      auto& child = node->children[ch];
      if (!child) child = std::make_unique<Node>();
      node = child.get();
    }
    node->rank = rank;
  }

  const Node* find_node(std::string_view prefix) const {
    const Node* node = &root_;
    for (unsigned char ch : prefix) {
      auto it = node->children.find(ch);
      if (it == node->children.end()) return nullptr;
      node = it->second.get();
    }
    return node;
  }

  // (word, rank) pairs below `prefix`, in trie DFS order.
  std::vector<std::pair<std::string, int>> words_with_prefix(std::string_view prefix) const {
    std::vector<std::pair<std::string, int>> out;
    const Node* start = find_node(prefix);
    if (!start) return out;
    std::string acc(prefix);
    walk(*start, acc, out);
    return out;
  }
  std::vector<std::pair<std::string, int>> all_words() const { return words_with_prefix(""); }

 private:
  static void walk(const Node& node, std::string& acc, std::vector<std::pair<std::string, int>>& out) {
    if (node.rank >= 0) out.push_back({acc, node.rank});
    for (const auto& [ch, child] : node.children) {
      acc.push_back(char(ch));
      walk(*child, acc, out);
      acc.pop_back();
    }
  }
  Node root_;
};

// A trie plus a flat copy of its words (decoded once) for the spell-check scan.
class Dictionary {
 public:
  struct Entry {
    std::string word;
    std::u32string chars;
    int rank;
  };

  // `text`: one word per line, most frequent first. The Google list contains a
  // few duplicate entries; the FIRST occurrence's rank (the more frequent
  // position) is kept so suggestion ordering stays meaningful.
  static Dictionary from_text(std::string_view text) {
    Dictionary d;
    std::size_t line_no = 0, pos = 0;
    while (pos <= text.size()) {
      std::size_t end = text.find('\n', pos);
      if (end == std::string_view::npos) end = text.size();
      std::string_view line = text.substr(pos, end - pos);
      while (!line.empty() && std::isspace(static_cast<unsigned char>(line.back()))) line.remove_suffix(1);
      while (!line.empty() && std::isspace(static_cast<unsigned char>(line.front()))) line.remove_prefix(1);
      if (!line.empty()) {
        const Trie::Node* n = d.trie_.find_node(line);
        if (!(n && n->rank >= 0)) {
          d.trie_.insert(line, int(line_no));
          d.entries_.push_back({std::string(line), dsa::decode_utf8(line), int(line_no)});
        }
      }
      ++line_no;
      pos = end + 1;
    }
    return d;
  }

  const Trie& trie() const { return trie_; }
  const std::vector<Entry>& entries() const { return entries_; }
  std::size_t size() const { return entries_.size(); }

 private:
  Trie trie_;
  std::vector<Entry> entries_;
};

inline std::string to_lower_ascii(std::string_view s) {
  std::string out(s);
  for (char& c : out) c = char(std::tolower(static_cast<unsigned char>(c)));
  return out;
}

// Top-k prefix completions by frequency (rank ascending).
inline std::vector<std::string> autocomplete(const Trie& trie, std::string_view prefix, std::size_t k) {
  if (prefix.empty()) return {};
  auto matches = trie.words_with_prefix(to_lower_ascii(prefix));
  std::sort(matches.begin(), matches.end(), [](const auto& a, const auto& b) { return a.second < b.second; });
  std::vector<std::string> out;
  for (std::size_t i = 0; i < matches.size() && i < k; ++i) out.push_back(std::move(matches[i].first));
  return out;
}

// Levenshtein distance with an upper bound: the exact distance if it is
// <= max_d, else max_d + 1.
inline int levenshtein_bounded(std::u32string_view a, std::u32string_view b, int max_d) {
  if (a == b) return 0;
  const int m = int(a.size()), n = int(b.size());
  if (std::abs(m - n) > max_d) return max_d + 1;
  std::vector<int> prev(n + 1), cur(n + 1);
  for (int j = 0; j <= n; ++j) prev[j] = j;
  for (int i = 1; i <= m; ++i) {
    cur[0] = i;
    int row_min = i;
    for (int j = 1; j <= n; ++j) {
      const int cost = a[i - 1] == b[j - 1] ? 0 : 1;
      cur[j] = std::min({prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost});
      row_min = std::min(row_min, cur[j]);
    }
    if (row_min > max_d) return max_d + 1;
    std::swap(prev, cur);
  }
  return prev[n] <= max_d ? prev[n] : max_d + 1;
}
inline int levenshtein_bounded(std::string_view a, std::string_view b, int max_d) {
  return levenshtein_bounded(dsa::decode_utf8(a), dsa::decode_utf8(b), max_d);
}

struct Correction {
  std::string word;
  int dist;
  int rank;
};

enum class Status { Empty, Correct, Prefix, Unknown };

inline const char* status_name(Status s) {
  switch (s) {
    case Status::Empty: return "empty";
    case Status::Correct: return "correct";
    case Status::Prefix: return "prefix";
    case Status::Unknown: return "unknown";
  }
  return "";
}

struct Options {
  std::size_t max_suggestions = 8, max_corrections = 3;
  int max_distance = 2;
};

struct Suggestion {
  Status status = Status::Empty;
  std::vector<std::string> items;          // prefix completions
  std::vector<Correction> corrections;     // "did you mean", only when the query is not a word
  std::size_t matches = 0;                 // total words starting with the query
};

// Combined lookup: exact word? prefix completions? spelling suggestions?
inline Suggestion suggest(const Dictionary& dict, std::string_view query, const Options& o = {}) {
  Suggestion r;
  const std::string q = to_lower_ascii(query);
  if (q.empty()) return r;
  const Trie::Node* node = dict.trie().find_node(q);
  const bool exact = node && node->rank >= 0;
  r.matches = dict.trie().words_with_prefix(q).size();
  r.items = autocomplete(dict.trie(), q, o.max_suggestions);
  if (!exact) {
    const std::u32string qc = dsa::decode_utf8(q);
    for (const auto& e : dict.entries()) {
      if (std::abs(int(e.chars.size()) - int(qc.size())) > o.max_distance) continue;
      const int d = levenshtein_bounded(qc, e.chars, o.max_distance);
      if (d <= o.max_distance) r.corrections.push_back({e.word, d, e.rank});
    }
    std::sort(r.corrections.begin(), r.corrections.end(), [](const Correction& a, const Correction& b) {
      return a.rank != b.rank ? a.rank < b.rank : a.dist < b.dist;
    });
    if (r.corrections.size() > o.max_corrections) r.corrections.resize(o.max_corrections);
  }
  r.status = exact ? Status::Correct : !r.items.empty() ? Status::Prefix : Status::Unknown;
  return r;
}

}  // namespace ac
