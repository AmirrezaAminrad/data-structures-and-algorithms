// AVL tree - a self-balancing binary search tree.
//
// Why AVL (rather than Red-Black): the invariant - every node's two subtree
// heights differ by at most 1 - is simple to state, simple to *test*, and
// each rebalance is a self-contained rotation pair (LL/RR/LR/RL).
//
// Height bound: a node of height h roots at least N(h) = N(h-1)+N(h-2)+1
// nodes, N(h) >= F(h+2)-1, hence h <= 1.4404*log2(n+2) - 0.328. Every
// operation restores |balance| <= 1 bottom-up, keeping all operations
// logarithmic.
//
// Duplicates: inserting an existing key is a no-op; deleting a missing key is
// a no-op.
//
// Optional `events` argument (used by the visualizer generator): collects a
// full-tree JSON snapshot with an explanatory note for step-through playback.
#pragma once
#include <algorithm>
#include <cstddef>
#include <cstdlib>
#include <functional>
#include <memory>
#include <sstream>
#include <stdexcept>
#include <string>
#include <utility>
#include <vector>

namespace avl {

struct Event {
  std::string note;
  std::string tree_json;  // empty => "no tree change" (e.g. successor swap announcement)
  int rot_delta = 0;      // single rotations performed by this step
};

template <class K, class Less = std::less<K>>
class AVLTree {
 public:
  struct Node {
    K key;
    std::unique_ptr<Node> left, right;
    int height = 1;  // leaf: 1 by definition (empty = 0)
    explicit Node(K k) : key(std::move(k)) {}
  };
  using NodePtr = std::unique_ptr<Node>;

  AVLTree() = default;
  template <class It>
  AVLTree(It first, It last) { for (; first != last; ++first) insert(*first); }
  AVLTree(std::initializer_list<K> keys) : AVLTree(keys.begin(), keys.end()) {}

  // True iff the key was newly inserted.
  bool insert(const K& key, std::vector<Event>* events = nullptr) {
    int new_rotations = 0;
    bool grew = false;
    root_ = insert_rec(std::move(root_), key, grew, new_rotations, events);
    rotations_ += new_rotations;
    if (grew && events) events->push_back({"inserted " + to_str(key), snapshot_json()});
    return grew;
  }

  // True iff the key was present and removed.
  bool erase(const K& key, std::vector<Event>* events = nullptr) {
    int new_rotations = 0;
    bool removed = false;
    root_ = erase_rec(std::move(root_), key, removed, new_rotations, events);
    rotations_ += new_rotations;
    if (removed && events) events->push_back({"deleted " + to_str(key), snapshot_json()});
    return removed;
  }

  bool contains(const K& key) const {
    const Node* n = root_.get();
    while (n) {
      if (less_(key, n->key)) n = n->left.get();
      else if (less_(n->key, key)) n = n->right.get();
      else return true;
    }
    return false;
  }

  std::size_t size() const { return inorder().size(); }
  int height() const { return h(root_.get()); }
  const Node* root() const { return root_.get(); }
  // Single rotations performed so far (a double rotation counts as 2).
  int rotations() const { return rotations_; }
  void clear() { root_.reset(); rotations_ = 0; }

  std::vector<K> inorder() const {
    std::vector<K> out;
    std::vector<const Node*> stack;
    const Node* n = root_.get();
    while (!stack.empty() || n) {
      while (n) { stack.push_back(n); n = n->left.get(); }
      n = stack.back(); stack.pop_back();
      out.push_back(n->key);
      n = n->right.get();
    }
    return out;
  }

  // Throws std::logic_error if any AVL/BST invariant is violated.
  void check_invariants() const { check(root_.get(), nullptr, nullptr); }

  // Nested JSON {"key":..,"height":..,"left":..,"right":..}; "null" for empty.
  std::string snapshot_json() const { return subtree_json(root_.get()); }

  static int balance_factor(const Node* n) { return h(n->left.get()) - h(n->right.get()); }

 private:
  static int h(const Node* n) { return n ? n->height : 0; }
  static void update(Node& n) { n.height = 1 + std::max(h(n.left.get()), h(n.right.get())); }

  static std::string to_str(const K& k) {
    std::ostringstream os;
    os << k;
    return os.str();
  }

  //      y            x
  //     / \          / \.
  //    x   C   =>   A   y        in-order A,x,B,y,C is preserved, so the BST
  //   / \              / \       property survives by construction. y is
  //  A   B            B   C      updated BEFORE x: it is now the lower node.
  static NodePtr rotate_right(NodePtr y) {
    NodePtr x = std::move(y->left);
    y->left = std::move(x->right);
    update(*y);
    x->right = std::move(y);
    update(*x);
    return x;
  }
  static NodePtr rotate_left(NodePtr x) {
    NodePtr y = std::move(x->right);
    x->right = std::move(y->left);
    update(*x);
    y->left = std::move(x);
    update(*y);
    return y;
  }

  // Restore |bf| <= 1 at this node (children are already balanced). If the
  // heavy child leans the other way a single rotation is NOT enough: the
  // 'inside' grandchild is rotated out first (LR -> LL, RL -> RR).
  static NodePtr rebalance(NodePtr n, int& rotations) {
    const int bal = balance_factor(n.get());
    if (bal > 1) {
      if (balance_factor(n->left.get()) < 0) {
        n->left = rotate_left(std::move(n->left));
        rotations += 2;
      } else {
        rotations += 1;
      }
      return rotate_right(std::move(n));
    }
    if (bal < -1) {
      if (balance_factor(n->right.get()) > 0) {
        n->right = rotate_right(std::move(n->right));
        rotations += 2;
      } else {
        rotations += 1;
      }
      return rotate_left(std::move(n));
    }
    return n;
  }

  NodePtr rebalance_noting(NodePtr n, int& new_rotations, std::vector<Event>* events) {
    int k = 0;
    n = rebalance(std::move(n), k);
    new_rotations += k;
    if (k && events)  // like the original visualizer: shows the rotated subtree
      events->push_back({"rotation x" + std::to_string(k) + " at " + to_str(n->key), subtree_json(n.get()), k});
    return n;
  }

  NodePtr insert_rec(NodePtr n, const K& key, bool& grew, int& new_rotations,
                     std::vector<Event>* events) {
    if (!n) { grew = true; return std::make_unique<Node>(key); }
    if (less_(key, n->key)) n->left = insert_rec(std::move(n->left), key, grew, new_rotations, events);
    else if (less_(n->key, key)) n->right = insert_rec(std::move(n->right), key, grew, new_rotations, events);
    else { grew = false; return n; }  // duplicate: no-op
    if (grew) {
      update(*n);
      n = rebalance_noting(std::move(n), new_rotations, events);
    }
    return n;
  }

  NodePtr erase_rec(NodePtr n, const K& key, bool& removed, int& new_rotations,
                    std::vector<Event>* events) {
    if (!n) { removed = false; return nullptr; }  // missing key: no-op
    if (less_(key, n->key)) {
      n->left = erase_rec(std::move(n->left), key, removed, new_rotations, events);
    } else if (less_(n->key, key)) {
      n->right = erase_rec(std::move(n->right), key, removed, new_rotations, events);
    } else {
      if (!n->left) { removed = true; return std::move(n->right); }  // 0 or 1 child
      if (!n->right) { removed = true; return std::move(n->left); }
      // Two children: swap in the in-order successor's key, then delete the
      // successor from the right subtree (the key travels as the argument, so
      // the recursion removes the successor's old node, not the new key).
      const Node* succ = n->right.get();
      while (succ->left) succ = succ->left.get();
      if (events)
        events->push_back({"replace " + to_str(n->key) + " with successor " + to_str(succ->key),
                           std::string()});
      n->key = succ->key;
      const K succ_key = succ->key;
      n->right = erase_rec(std::move(n->right), succ_key, removed, new_rotations, events);
    }
    if (removed) {
      update(*n);
      n = rebalance_noting(std::move(n), new_rotations, events);
    }
    return n;
  }

  void check(const Node* n, const K* lo, const K* hi) const {
    if (!n) return;
    if ((lo && !less_(*lo, n->key)) || (hi && !less_(n->key, *hi)))
      throw std::logic_error("BST order violated at " + to_str(n->key));
    check(n->left.get(), lo, &n->key);
    check(n->right.get(), &n->key, hi);
    const int lh = h(n->left.get()), rh = h(n->right.get());
    if (n->height != 1 + std::max(lh, rh)) throw std::logic_error("stale height at " + to_str(n->key));
    if (std::abs(lh - rh) > 1) throw std::logic_error("unbalanced node " + to_str(n->key));
  }

  static std::string subtree_json(const Node* n) {
    std::ostringstream os;
    write_json(os, n);
    return os.str();
  }
  static void write_json(std::ostringstream& os, const Node* n) {
    if (!n) { os << "null"; return; }
    os << "{\"key\":" << n->key << ",\"height\":" << n->height << ",\"left\":";
    write_json(os, n->left.get());
    os << ",\"right\":";
    write_json(os, n->right.get());
    os << "}";
  }

  NodePtr root_;
  int rotations_ = 0;
  Less less_{};
};

}  // namespace avl
