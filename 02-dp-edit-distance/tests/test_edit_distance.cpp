// Correctness tests for the four edit-distance implementations.
#include <gtest/gtest.h>

#include <random>

#include "edit_distance.hpp"

using namespace ed;

namespace {

class PerImpl : public ::testing::TestWithParam<Named> {
 protected:
  int run(std::string_view a, std::string_view b) const { return GetParam().fn(a, b); }
};
std::string impl_name(const ::testing::TestParamInfo<Named>& i) { return i.param.name; }

std::string random_string(std::mt19937& rng, const std::string& alphabet, std::size_t len) {
  std::string s;
  for (std::size_t i = 0; i < len; ++i) s += alphabet[rng() % alphabet.size()];
  return s;
}

}  // namespace

INSTANTIATE_TEST_SUITE_P(All, PerImpl, ::testing::ValuesIn(kAll), impl_name);

TEST_P(PerImpl, ClassicExamples) {
  EXPECT_EQ(run("kitten", "sitting"), 3);       // k->s, e->i, insert g
  EXPECT_EQ(run("flaw", "lawn"), 2);
  EXPECT_EQ(run("intention", "execution"), 5);  // classic NLP textbook pair
}

TEST_P(PerImpl, EmptyAndSingle) {
  EXPECT_EQ(run("", ""), 0);
  EXPECT_EQ(run("", "abc"), 3);
  EXPECT_EQ(run("abc", ""), 3);
  EXPECT_EQ(run("a", "a"), 0);
  EXPECT_EQ(run("a", "b"), 1);
}

TEST_P(PerImpl, IdenticalAndUnicode) {
  EXPECT_EQ(run("same", "same"), 0);
  EXPECT_EQ(run("héllo", "hello"), 1);       // one code point, two UTF-8 bytes
  EXPECT_EQ(run("データ", "デーダ"), 1);
  EXPECT_EQ(run("😀a", "a"), 1);              // 4-byte code point counts once
}

TEST_P(PerImpl, Symmetry) {
  EXPECT_EQ(run("kitten", "sitting"), run("sitting", "kitten"));
  EXPECT_EQ(run("abcdef", "azced"), run("azced", "abcdef"));
}

TEST_P(PerImpl, AgreesWithNaiveOnRandomPairs) {
  // Alphabets of different sizes: tiny ones create many matches (free-diagonal
  // branch), large ones exercise the 3-way substitution branches. Lengths stay
  // within the naive cap because naive() is the reference oracle.
  std::mt19937 rng(123);
  const std::string alphabets[] = {"ab", "abcde", "abcdefghij", "abcdefghijklmnopqrstuvwxyz"};
  for (int t = 0; t < 150; ++t) {
    const std::string& alpha = alphabets[rng() % 4];
    const std::string a = random_string(rng, alpha, rng() % (kNaiveMaxLen + 1));
    const std::string b = random_string(rng, alpha, rng() % (kNaiveMaxLen + 1));
    EXPECT_EQ(run(a, b), naive(a, b)) << a << " / " << b;
  }
}

TEST_P(PerImpl, TriangleInequality) {
  // Going a -> b -> c can never beat going a -> c directly.
  std::mt19937 rng(7);
  for (int t = 0; t < 40; ++t) {
    const std::string a = random_string(rng, "abcd", rng() % 11), b = random_string(rng, "abcd", rng() % 11),
                      c = random_string(rng, "abcd", rng() % 11);
    EXPECT_LE(run(a, c), run(a, b) + run(b, c));
  }
}

TEST(Guards, NaiveRefusesLongInput) {
  try {
    naive(std::string(kNaiveMaxLen + 1, 'x'), "yyy");
    FAIL() << "expected exception";
  } catch (const std::invalid_argument& e) {
    EXPECT_NE(std::string(e.what()).find("capped"), std::string::npos);
  }
}

TEST(Guards, NaiveAcceptsAtCap) {
  EXPECT_EQ(naive(std::string(kNaiveMaxLen, 'x'), std::string(kNaiveMaxLen, 'y')), int(kNaiveMaxLen));
}

TEST(Guards, OptimizedBothOrientations) {
  EXPECT_EQ(optimized("abc", "abcdefghij"), tabulated("abc", "abcdefghij"));
  EXPECT_EQ(optimized("abcdefghij", "abc"), tabulated("abcdefghij", "abc"));
}

TEST(Guards, MemoizedHandlesDeepInput) {
  // 400 + 402 chars => an ~800-frame initial descent before anything is cached.
  std::mt19937 rng(1);
  const std::string a = random_string(rng, "abcd", 400), b = "x" + a + "y";
  EXPECT_EQ(memoized(a, b), 2);
  EXPECT_EQ(tabulated(a, b), 2);
}

TEST(Guards, LargeAgreement) {
  std::mt19937 rng(42);
  const std::string a = random_string(rng, "abcdefgh", 600), b = random_string(rng, "abcdefgh", 600);
  const int t = tabulated(a, b);
  EXPECT_EQ(optimized(a, b), t);
  EXPECT_EQ(memoized(a, b), t);
}

TEST(Guards, InvalidUtf8DecodesAsReplacementChar) {
  EXPECT_EQ(dsa::decode_utf8("\xFF").size(), 1u);
  EXPECT_EQ(dsa::decode_utf8("\xC3").size(), 1u);  // truncated 2-byte sequence
  EXPECT_EQ(dsa::decode_utf8("a\xE3\x83").size(), 3u);  // each stray byte becomes one U+FFFD
}
