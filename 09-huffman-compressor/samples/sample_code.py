"""AVL tree — a self-balancing binary search tree.

Why AVL (rather than Red-Black): the invariant — every node's two subtree
heights differ by at most 1 — is simple to state, simple to *test*, and each
rebalance is a self-contained rotation pair (LL/RR/LR/RL). Red-Black trees
do fewer rotations on mixed workloads but their color invariants and delete
fix-ups are far subtler; for a portfolio whose point is explainability,
AVL is the better trade. (See README for the full discussion.)

Invariant (why it bounds height): a node of height h has a subtree of at
least size N(h) = N(h-1) + N(h-2) + 1 (worst case: one child height h-1,
the other h-2), and N(h) >= F(h+2) - 1 by induction, so n <= N(h) gives
h <= 1.4404 * log2(n + 2) - 0.328. Every operation restores |balance| <= 1
bottom-up, which is exactly what keeps the height — and thus all
operations — logarithmic.

Duplicates: inserting an existing key is a no-op; deleting a missing key is
a no-op. (A count field would make it a multiset; that's out of scope here
and stated as an assumption in the README.)
"""

from __future__ import annotations


class Node:
    __slots__ = ("key", "left", "right", "height")

    def __init__(self, key):
        self.key = key
        self.left = None
        self.right = None
        self.height = 1  # leaf: height 1 by definition (empty = 0)


def _h(node) -> int:
    return node.height if node is not None else 0


def _update(node) -> None:
    node.height = 1 + max(_h(node.left), _h(node.right))


def _bf(node) -> int:
    """Balance factor: height(left) - height(right). AVL keeps it in {-1,0,1}."""
    return _h(node.left) - _h(node.right)


def _rotate_right(y: Node) -> Node:
    """      y            x
            / \\          / \\
           x   C   =>   A   y
          / \\              / \\
         A   B            B   C
    In-order sequence A, x, B, y, C is preserved (x keeps A, B hangs under
    y, which keeps C) — so the BST property survives the rotation by
    construction. Height bookkeeping must update y BEFORE x: y is now the
    lower node and its height depends on its (new) children."""
    x = y.left
    t = x.right
    x.right = y
    y.left = t
    _update(y)
    _update(x)
    return x


def _rotate_left(x: Node) -> Node:
    """Mirror image of _rotate_right."""
    y = x.right
    t = y.left
    y.left = x
    x.right = t
    _update(x)
    _update(y)
    return y


def _rebalance(node: Node) -> tuple[Node, int]:
    """Restore |balance factor| <= 1 at this node (children are already
    balanced — insert/delete fix them before returning up the recursion).

    Left-heavy (bf > 1): the left child's own balance discriminates the two
    cases. If its right side is heavier (bf < 0) a single right rotation is
    NOT enough — the 'inside' grandchild must first be rotated out ('LR'
    becomes 'LL'). Mirrored logic for right-heavy.

    Returns (new subtree root, number of single rotations used)."""
    bal = _bf(node)
    if bal > 1:
        if _bf(node.left) < 0:          # Left-Right: straighten first
            node.left = _rotate_left(node.left)
            return _rotate_right(node), 2
        return _rotate_right(node), 1   # Left-Left
    if bal < -1:
        if _bf(node.right) > 0:         # Right-Left
            node.right = _rotate_right(node.right)
            return _rotate_left(node), 2
        return _rotate_left(node), 1    # Right-Right
    return node, 0


class AVLTree:
    def __init__(self, keys=()):
        self.root = None
        self.rotations = 0  # single rotations performed (LR/RL count as 2)
        for k in keys:
            self.insert(k)

    # ------------------------------------------------------------------ #
    def insert(self, key) -> None:
        self.root, grew = self._insert(self.root, key)

    def _insert(self, node, key):
        if node is None:
            return Node(key), True
        if key < node.key:
            node.left, grew = self._insert(node.left, key)
        elif key > node.key:
            node.right, grew = self._insert(node.right, key)
        else:
            return node, False  # duplicate: no-op (see module docstring)
        if grew:
            _update(node)
            node, n_rotations = _rebalance(node)
            self.rotations += n_rotations
        return node, grew

    def _rotations_done(self, before):
        # _rebalance performs 0, 1 or 2 single rotations; the counter is the
        # honest measure of structural work.
        return self.rotations - before

    # ------------------------------------------------------------------ #
    def delete(self, key) -> None:
        self.root = self._delete(self.root, key)

    def _delete(self, node, key):
        if node is None:
            return None  # missing key: no-op
        if key < node.key:
            node.left = self._delete(node.left, key)
        elif key > node.key:
            node.right = self._delete(node.right, key)
        else:
            if node.left is None:
                return node.right   # 0 or 1 child (right may be None)
            if node.right is None:
                return node.left
            # Two children: swap in the in-order successor's key, then
            # delete the successor from the right subtree — its removal is
            # what may unbalance ancestors, handled by the rebalance below.
            succ = node.right
            while succ.left:
                succ = succ.left
            node.key = succ.key
            node.right = self._delete(node.right, succ.key)
        _update(node)
        node, n_rotations = _rebalance(node)
        self.rotations += n_rotations
        return node

    # ------------------------------------------------------------------ #
    def __contains__(self, key) -> bool:
        node = self.root
        while node is not None:
            if key < node.key:
                node = node.left
            elif key > node.key:
                node = node.right
            else:
                return True
        return False

    def __len__(self) -> int:
        return sum(1 for _ in self.inorder())

    def height(self) -> int:
        return _h(self.root)

    def inorder(self):
        stack, node = [], self.root
        while stack or node is not None:
            while node is not None:
                stack.append(node)
                node = node.left
            node = stack.pop()
            yield node.key
            node = node.right

    # ------------------------------------------------------------------ #
    def check_invariants(self) -> None:
        """Raise AssertionError if any AVL/BST invariant is violated.
        Used after every batch of operations in the tests."""
        def walk(node, lo, hi):
            if node is None:
                return 0
            assert lo < node.key < hi, f"BST order violated at {node.key}"
            lh = walk(node.left, lo, node.key)
            rh = walk(node.right, node.key, hi)
            assert node.height == 1 + max(lh, rh), f"stale height at {node.key}"
            assert abs(lh - rh) <= 1, f"unbalanced node {node.key} (bf={lh-rh})"
            return 1 + max(lh, rh)
        walk(self.root, float("-inf"), float("inf"))
