// AVL tree tests: structural invariants, known rotation cases, and a long
// random insert/delete sequence with re-validation every 500 operations.
#include <gtest/gtest.h>

#include <cmath>
#include <random>

#include "avl.hpp"

using avl::AVLTree;
using Tree = AVLTree<int>;

namespace {

// Full structural audit: BST order, stored heights, |balance| <= 1.
void assert_healthy(const Tree& t) {
  EXPECT_NO_THROW(t.check_invariants());
  auto keys = t.inorder();
  EXPECT_TRUE(std::is_sorted(keys.begin(), keys.end()));
  EXPECT_TRUE(std::adjacent_find(keys.begin(), keys.end()) == keys.end())
      << "inorder must be duplicate-free";
}

int avl_bound(double n) { return int(std::ceil(1.4404 * std::log2(n + 2))); }

}  // namespace

TEST(Basics, EmptyTree) {
  Tree t;
  EXPECT_EQ(t.size(), 0u);
  EXPECT_EQ(t.height(), 0);
  EXPECT_EQ(t.root(), nullptr);
  EXPECT_FALSE(t.contains(5));
  EXPECT_FALSE(t.erase(5));  // deleting from empty: no-op
  assert_healthy(t);
}

TEST(Basics, SingleAndDuplicates) {
  Tree t;
  EXPECT_TRUE(t.insert(7));
  EXPECT_EQ(t.size(), 1u);
  EXPECT_TRUE(t.contains(7));
  EXPECT_EQ(t.height(), 1);
  EXPECT_FALSE(t.insert(7));  // duplicate: no-op
  EXPECT_EQ(t.size(), 1u);
  EXPECT_EQ(t.rotations(), 0);
  assert_healthy(t);
}

TEST(Basics, MissingKeyDeleteNoop) {
  Tree t{5, 3, 8};
  auto before = t.inorder();
  EXPECT_FALSE(t.erase(4));
  EXPECT_EQ(t.inorder(), before);
  assert_healthy(t);
}

TEST(Basics, ContainsAfterDeletes) {
  Tree t;
  for (int k = 0; k < 100; ++k) t.insert(k);
  for (int k = 0; k < 100; k += 2) t.erase(k);
  for (int k = 0; k < 100; k += 2) EXPECT_FALSE(t.contains(k));
  for (int k = 1; k < 100; k += 2) EXPECT_TRUE(t.contains(k));
}

// The four canonical insertion cases - exactly what the visualizer shows.
TEST(RotationCases, LLSingleRightRotation) {
  Tree t{3, 2, 1};
  EXPECT_EQ(t.root()->key, 2);
  EXPECT_EQ(t.root()->left->key, 1);
  EXPECT_EQ(t.root()->right->key, 3);
  EXPECT_EQ(t.rotations(), 1);
  assert_healthy(t);
}

TEST(RotationCases, RRSingleLeftRotation) {
  Tree t{1, 2, 3};
  EXPECT_EQ(t.root()->key, 2);
  EXPECT_EQ(t.root()->left->key, 1);
  EXPECT_EQ(t.root()->right->key, 3);
  EXPECT_EQ(t.rotations(), 1);
  assert_healthy(t);
}

TEST(RotationCases, LRDoubleRotation) {
  Tree t{3, 1, 2};
  EXPECT_EQ(t.root()->key, 2);
  EXPECT_EQ(t.rotations(), 2);
  assert_healthy(t);
}

TEST(RotationCases, RLDoubleRotation) {
  Tree t{1, 3, 2};
  EXPECT_EQ(t.root()->key, 2);
  EXPECT_EQ(t.rotations(), 2);
  assert_healthy(t);
}

TEST(RotationCases, DeleteTriggersRotation) {
  Tree t{1, 2, 3, 4};  // root 2, right child 3 (with right child 4)
  EXPECT_EQ(t.root()->key, 2);
  t.erase(1);          // right-heavy => left rotation at the root
  EXPECT_EQ(t.root()->key, 3);
  EXPECT_EQ(t.inorder(), (std::vector<int>{2, 3, 4}));
  assert_healthy(t);
}

TEST(RotationCases, TwoChildDeleteUsesSuccessor) {
  Tree t{5, 3, 8, 7, 9};
  t.erase(5);  // two children: successor 7 takes its place
  EXPECT_FALSE(t.contains(5));
  EXPECT_TRUE(t.contains(7));
  EXPECT_EQ(t.inorder(), (std::vector<int>{3, 7, 8, 9}));
  assert_healthy(t);
}

TEST(BalanceUnderLoad, SequentialInsertsStayLogarithmic) {
  // 0..2047 in sorted order (worst case for a plain BST) must respect ~1.44*log2(n+2).
  const int n = 2048;
  Tree t;
  for (int k = 0; k < n; ++k) t.insert(k);
  EXPECT_LE(t.height(), avl_bound(n));
  EXPECT_GE(t.height(), int(std::floor(std::log2(n))));  // can't beat information theory
  assert_healthy(t);
  EXPECT_GT(t.rotations(), 0);
}

TEST(BalanceUnderLoad, ReverseInserts) {
  Tree t;
  for (int k = 500; k > 0; --k) t.insert(k);
  EXPECT_LE(t.height(), avl_bound(500));
  assert_healthy(t);
}

TEST(BalanceUnderLoad, LongRandomSequence) {
  // 20,000 mixed inserts/deletes; full invariant audit every 500 ops.
  std::mt19937 rng(2024);
  Tree t;
  for (int op = 1; op <= 20000; ++op) {
    const int key = int(rng() % 5001);
    if (op % 3 == 0) t.erase(key); else t.insert(key);
    if (op % 500 == 0) assert_healthy(t);
  }
  assert_healthy(t);
  if (t.size() >= 2) {
    EXPECT_LE(t.height(), avl_bound(double(t.size())));
  }
}

TEST(BalanceUnderLoad, HeightMatchesStoredValue) {
  Tree t{9, 4, 15, 2, 6, 12, 17, 1};
  EXPECT_EQ(t.height(), t.root()->height);
  assert_healthy(t);
}

TEST(BalanceUnderLoad, VsNaiveBstHeightContrast) {
  struct NaiveBST {  // deliberately unbalanced: same insert path, no rotations
    struct N { int key; N *l = nullptr, *r = nullptr; };
    std::vector<std::unique_ptr<N>> pool;
    N* root = nullptr;
    int height = 0;
    void insert(int key) {
      int depth = 0;
      N *node = root, *parent = nullptr;
      while (node) { parent = node; node = key < node->key ? node->l : node->r; ++depth; }
      pool.push_back(std::make_unique<N>(N{key}));
      N* fresh = pool.back().get();
      if (!parent) root = fresh;
      else if (key < parent->key) parent->l = fresh;
      else parent->r = fresh;
      height = std::max(height, depth + 1);
    }
  };
  const int n = 256;
  Tree t;
  NaiveBST naive;
  for (int k = 0; k < n; ++k) { t.insert(k); naive.insert(k); }
  EXPECT_LE(t.height(), 9);      // 1.44*log2(258) ~= 11.7, actual ~9
  EXPECT_EQ(naive.height, n);    // the degenerate chain
}

// Pinned against the original Python implementation: the same deterministic
// operation sequence (LCG below) produced these exact figures there.
TEST(Reference, MatchesPythonImplementation) {
  Tree t;
  for (int k : {1, 2, 3, 3, 2, 1, 1, 3, 2}) t.insert(k);  // LL/RR/RL/LR cases + duplicates
  std::uint64_t x = 12345;
  for (int i = 0; i < 2000; ++i) {
    x = (x * 1103515245ULL + 12345ULL) & 0x7fffffffULL;
    const int key = int((x >> 8) % 301);
    if ((x >> 4) % 100 < 35) t.erase(key); else t.insert(key);
  }
  const std::uint64_t P = (1ULL << 61) - 1;
  std::uint64_t h = 0;
  for (int k : t.inorder()) h = std::uint64_t(((unsigned __int128)h * 1000003 + k + 1) % P);
  EXPECT_EQ(t.size(), 196u);
  EXPECT_EQ(t.rotations(), 481);
  EXPECT_EQ(t.height(), 9);
  EXPECT_EQ(h, 1999411819783456014ULL);

  Tree seq;
  for (int k = 0; k < 2048; ++k) seq.insert(k);
  EXPECT_EQ(seq.height(), 12);
  EXPECT_EQ(seq.rotations(), 2036);
}

TEST(Events, InsertRecordsRotationAndFinalSnapshot) {
  Tree t;
  std::vector<avl::Event> ev;
  t.insert(1, &ev); t.insert(2, &ev);
  ev.clear();
  t.insert(3, &ev);  // RR -> one left rotation
  ASSERT_EQ(ev.size(), 2u);
  EXPECT_EQ(ev[0].rot_delta, 1);
  EXPECT_EQ(ev[1].note, "inserted 3");
  EXPECT_EQ(ev[1].tree_json,
            "{\"key\":2,\"height\":2,\"left\":{\"key\":1,\"height\":1,\"left\":null,\"right\":null},"
            "\"right\":{\"key\":3,\"height\":1,\"left\":null,\"right\":null}}");
}

TEST(Events, TwoChildDeleteAnnouncesSuccessor) {
  Tree t{5, 3, 8, 7, 9};
  std::vector<avl::Event> ev;
  t.erase(5, &ev);
  ASSERT_GE(ev.size(), 2u);
  EXPECT_EQ(ev.front().note, "replace 5 with successor 7");
  EXPECT_TRUE(ev.front().tree_json.empty());
  EXPECT_EQ(ev.back().note, "deleted 5");
}
