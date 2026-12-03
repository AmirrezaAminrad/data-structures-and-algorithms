// Autocomplete / spell-check tests against the real 10,000-word list, using
// independent brute-force references computed from the same data.
#include <gtest/gtest.h>

#include <algorithm>
#include <fstream>
#include <iterator>
#include <map>
#include <random>
#include <sstream>

#include "autocomplete.hpp"

using namespace ac;

namespace {

const std::string kRoot = AC_PROJECT_DIR;

const std::string& words_text() {
  static const std::string text = [] {
    std::ifstream f(kRoot + "/data/google-10000-english-usa.txt", std::ios::binary);
    return std::string(std::istreambuf_iterator<char>(f), std::istreambuf_iterator<char>());
  }();
  return text;
}

const Dictionary& dict() {
  static const Dictionary d = Dictionary::from_text(words_text());
  return d;
}

std::vector<std::string> split_lines(const std::string& text) {
  std::vector<std::string> lines;
  std::istringstream in(text);
  for (std::string line; std::getline(in, line);) {
    while (!line.empty() && (line.back() == '\r' || line.back() == ' ')) line.pop_back();
    lines.push_back(line);
  }
  return lines;
}

// Independent brute-force references. The raw list contains duplicate
// entries; the dictionary keeps the FIRST occurrence's rank, so the
// reference dedupes identically.
std::vector<std::pair<std::string, int>> ref_entries() {
  std::map<std::string, int> seen;
  const auto lines = split_lines(words_text());
  for (int i = 0; i < int(lines.size()); ++i)
    if (!lines[i].empty() && !seen.count(lines[i])) seen[lines[i]] = i;
  return {seen.begin(), seen.end()};
}

std::vector<std::string> ref_autocomplete(const std::string& prefix, std::size_t k) {
  auto entries = ref_entries();
  std::vector<std::pair<std::string, int>> hits;
  for (const auto& e : entries)
    if (e.first.rfind(prefix, 0) == 0) hits.push_back(e);
  std::sort(hits.begin(), hits.end(), [](const auto& a, const auto& b) { return a.second < b.second; });
  std::vector<std::string> out;
  for (std::size_t i = 0; i < hits.size() && i < k; ++i) out.push_back(hits[i].first);
  return out;
}

int ref_levenshtein(const std::string& sa, const std::string& sb) {
  const auto a = dsa::decode_utf8(sa), b = dsa::decode_utf8(sb);
  std::vector<std::vector<int>> dp(a.size() + 1, std::vector<int>(b.size() + 1, 0));
  for (std::size_t i = 0; i <= a.size(); ++i) dp[i][0] = int(i);
  for (std::size_t j = 0; j <= b.size(); ++j) dp[0][j] = int(j);
  for (std::size_t i = 1; i <= a.size(); ++i)
    for (std::size_t j = 1; j <= b.size(); ++j)
      dp[i][j] = std::min({dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] == b[j - 1] ? 0 : 1)});
  return dp[a.size()][b.size()];
}

}  // namespace

// ------------------------------------------------------------ word list
TEST(WordList, BundledAndFrequencyOrdered) {
  const auto words = split_lines(words_text());
  ASSERT_EQ(words.size(), 10000u);
  EXPECT_EQ((std::vector<std::string>(words.begin(), words.begin() + 6)),
            (std::vector<std::string>{"the", "of", "and", "to", "a", "in"}));
}

TEST(Trie, MatchesReference) {
  const auto ref = ref_entries();
  auto got = dict().trie().all_words();
  ASSERT_EQ(got.size(), ref.size()) << "trie lost words";
  EXPECT_EQ(dict().size(), ref.size());
  std::sort(got.begin(), got.end());
  EXPECT_EQ(got, ref);  // both sorted by (word, rank)
  for (const char* p : {"the", "hel", "qu", "zz", "a", "pro", "mis", "xylo"})
    EXPECT_EQ(autocomplete(dict().trie(), p, 10), ref_autocomplete(p, 10)) << "prefix " << p;
}

TEST(Trie, DuplicateKeepsFirstRank) {
  const Dictionary d = Dictionary::from_text("alpha\nbeta\nalpha\ngamma\n");
  EXPECT_EQ(d.size(), 3u);
  const auto* n = d.trie().find_node("alpha");
  ASSERT_NE(n, nullptr);
  EXPECT_EQ(n->rank, 0);
  EXPECT_EQ(d.trie().find_node("gamma")->rank, 3);  // rank = line number, duplicates still consume a line
}

TEST(Autocomplete, TopKByFrequency) {
  EXPECT_EQ(autocomplete(dict().trie(), "te", 5), ref_autocomplete("te", 5));
  for (const char* p : {"a", "b", "re", "un"}) {
    const auto one = autocomplete(dict().trie(), p, 1);
    ASSERT_EQ(one.size(), 1u);
    EXPECT_EQ(one[0], ref_autocomplete(p, 1)[0]) << p;
  }
  EXPECT_TRUE(autocomplete(dict().trie(), "qqqqzz", 5).empty());  // no matches
  EXPECT_TRUE(autocomplete(dict().trie(), "", 5).empty());        // empty prefix
}

// ----------------------------------------------------------- Levenshtein
TEST(Levenshtein, MatchesReference) {
  const std::pair<const char*, const char*> cases[] = {
      {"kitten", "sitting"}, {"flaw", "lawn"}, {"", "abc"}, {"abc", ""},
      {"same", "same"}, {"a", "b"}, {"héllo", "hello"}, {"recieve", "receive"}};
  for (auto [a, b] : cases) EXPECT_EQ(levenshtein_bounded(a, b, 10), ref_levenshtein(a, b)) << a << "/" << b;
  // bounded behaviour: answers above max_d are clamped to max_d + 1
  EXPECT_EQ(levenshtein_bounded("kitten", "sitting", 2), 3);
  EXPECT_EQ(levenshtein_bounded("kitten", "sitting", 3), 3);
}

TEST(Levenshtein, EarlyAbandonNeverChangesSmallAnswers) {
  std::mt19937 rng(9);
  auto word = [&] {
    std::string s;
    for (int i = 0, n = 1 + int(rng() % 8); i < n; ++i) s += "abcd"[rng() % 4];
    return s;
  };
  for (int t = 0; t < 200; ++t) {
    const std::string a = word(), b = word();
    const int max_d = 1 + int(rng() % 4), ref = ref_levenshtein(a, b), got = levenshtein_bounded(a, b, max_d);
    EXPECT_EQ(got, ref <= max_d ? ref : max_d + 1) << a << "/" << b << " max_d=" << max_d;
  }
}

// --------------------------------------------------------------- suggest
TEST(Suggest, ExactWordIsCorrect) {
  EXPECT_EQ(suggest(dict(), "hello").status, Status::Correct);
  EXPECT_EQ(suggest(dict(), "HELLO").status, Status::Correct);  // case-insensitive
  EXPECT_TRUE(suggest(dict(), "hello").corrections.empty());
}

TEST(Suggest, NonWordPrefixReportsCompletions) {
  const Suggestion s = suggest(dict(), "wond");  // not a word; wonder/wonderful/... are
  EXPECT_EQ(s.status, Status::Prefix);
  ASSERT_FALSE(s.items.empty());
  for (const auto& w : s.items) EXPECT_EQ(w.rfind("wond", 0), 0u) << w;
  EXPECT_GT(s.matches, 0u);
}

TEST(Suggest, ClassicMisspellingsSurfaceTheRightWord) {
  const std::pair<const char*, const char*> typos[] = {{"wrold", "world"}, {"teh", "the"}, {"recieve", "receive"}};
  for (auto [typo, right] : typos) {
    const Suggestion s = suggest(dict(), typo);
    ASSERT_FALSE(s.corrections.empty()) << typo;
    EXPECT_TRUE(std::any_of(s.corrections.begin(), s.corrections.end(),
                            [&](const Correction& c) { return c.word == right; }))
        << typo << " should suggest " << right;
    EXPECT_LE(s.corrections[0].dist, 2);
  }
}

TEST(Suggest, CorrectionsSortedByRankThenDistance) {
  const Suggestion s = suggest(dict(), "wrold");
  for (std::size_t i = 1; i < s.corrections.size(); ++i) {
    const auto& p = s.corrections[i - 1];
    const auto& c = s.corrections[i];
    EXPECT_TRUE(p.rank < c.rank || (p.rank == c.rank && p.dist < c.dist));
  }
}

TEST(Suggest, GibberishClaimsNothing) {
  const Suggestion s = suggest(dict(), "qqqqzzzz");
  EXPECT_EQ(s.status, Status::Unknown);
  EXPECT_TRUE(s.corrections.empty());
  EXPECT_EQ(suggest(dict(), "").status, Status::Empty);
}

TEST(Suggest, ResultShape) {
  const Suggestion s = suggest(dict(), "wrold");
  EXPECT_EQ(s.status, Status::Unknown);  // no word starts with "wrold"
  EXPECT_EQ(dict().size(), 9989u);       // 10,000 lines minus 11 duplicate entries
  ASSERT_FALSE(s.corrections.empty());
  EXPECT_LE(s.corrections[0].dist, 2);
}
