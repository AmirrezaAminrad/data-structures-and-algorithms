// Binary trees: traversals, reconstruction from traversals, expression trees,
// array (sequential) representation and the red-black property checker.

export interface TNode {
  key: number | string;
  left: TNode | null;
  right: TNode | null;
  red?: boolean;
  height?: number;
}

export const node = (key: number | string, left: TNode | null = null, right: TNode | null = null): TNode => ({ key, left, right });

export type Order = "pre" | "in" | "post" | "level";

/** Visit order of each traversal (VLR, LVR, LRV, breadth-first). */
export function traverse(root: TNode | null, order: Order): TNode[] {
  const out: TNode[] = [];
  if (order === "level") {
    const q = root ? [root] : [];
    for (let h = 0; h < q.length; h++) {
      out.push(q[h]);
      if (q[h].left) q.push(q[h].left!);
      if (q[h].right) q.push(q[h].right!);
    }
    return out;
  }
  const walk = (n: TNode | null) => {
    if (!n) return;
    if (order === "pre") out.push(n);
    walk(n.left);
    if (order === "in") out.push(n);
    walk(n.right);
    if (order === "post") out.push(n);
  };
  walk(root);
  return out;
}

export const keys = (ns: TNode[]) => ns.map((n) => String(n.key)).join("");

/**
 * Rebuild a tree from its in-order plus pre- or post-order (one traversal alone is ambiguous).
 * Keys must be distinct single characters. Throws a readable Error on inconsistent input.
 */
export function rebuild(inorder: string, other: string, kind: "pre" | "post"): TNode | null {
  if (inorder.length !== other.length) throw new Error("length");
  if (new Set(inorder).size !== inorder.length) throw new Error("duplicate");
  const seq = kind === "pre" ? other : [...other].reverse().join("");
  let k = 0;
  const build = (lo: number, hi: number): TNode | null => {
    if (lo > hi) return null;
    const c = seq[k++];
    const m = inorder.indexOf(c, lo);
    if (m < 0 || m > hi) throw new Error("mismatch");
    const n = node(c);
    if (kind === "pre") {
      n.left = build(lo, m - 1);
      n.right = build(m + 1, hi);
    } else {
      n.right = build(m + 1, hi); // reversed post-order is root, right, left
      n.left = build(lo, m - 1);
    }
    return n;
  };
  return build(0, inorder.length - 1);
}

/* ───────────── expression trees (slide 136) ───────────── */

const PREC: Record<string, number> = { "+": 1, "-": 1, "*": 2, "/": 2, "^": 3 };

/** Infix → expression tree by shunting-yard. Operands: letters or integers. ^ is right-associative. */
export function parseExpr(src: string): TNode {
  const toks = src.match(/\d+|[A-Za-z]|[-+*/^()]/g) ?? [];
  if (toks.join("") !== src.replace(/\s+/g, "")) throw new Error("bad character");
  const out: TNode[] = [], ops: string[] = [];
  const reduce = () => {
    const op = ops.pop()!;
    const r = out.pop(), l = out.pop();
    if (!l || !r) throw new Error("missing operand");
    out.push(node(op, l, r));
  };
  let expectOperand = true;
  for (const t of toks) {
    if (/^\w+$/.test(t)) {
      if (!expectOperand) throw new Error("missing operator");
      out.push(node(/^\d+$/.test(t) ? Number(t) : t));
      expectOperand = false;
    } else if (t === "(") {
      if (!expectOperand) throw new Error("missing operator");
      ops.push(t);
    } else if (t === ")") {
      while (ops.length && ops.at(-1) !== "(") reduce();
      if (!ops.length) throw new Error("unbalanced");
      ops.pop();
    } else {
      if (expectOperand) throw new Error("missing operand");
      while (ops.length && ops.at(-1) !== "(" && (PREC[ops.at(-1)!] > PREC[t] || (PREC[ops.at(-1)!] === PREC[t] && t !== "^"))) reduce();
      ops.push(t);
      expectOperand = true;
    }
  }
  if (expectOperand) throw new Error("missing operand");
  while (ops.length) {
    if (ops.at(-1) === "(") throw new Error("unbalanced");
    reduce();
  }
  if (out.length !== 1) throw new Error("bad expression");
  return out[0];
}

/** Value of an all-numeric expression tree, or null if it has variables. */
export function evalExpr(n: TNode): number | null {
  if (!n.left || !n.right) return typeof n.key === "number" ? n.key : null;
  const a = evalExpr(n.left), b = evalExpr(n.right);
  if (a === null || b === null) return null;
  switch (n.key) {
    case "+": return a + b;
    case "-": return a - b;
    case "*": return a * b;
    case "/": return a / b;
    default: return a ** b;
  }
}

/** Sequential representation: node at index i has children at 2i and 2i+1 (1-based); null = empty slot. */
export function toArray(root: TNode | null): (TNode | null)[] {
  const arr: (TNode | null)[] = [null];
  const put = (n: TNode | null, i: number) => {
    if (!n) return;
    while (arr.length <= i) arr.push(null);
    arr[i] = n;
    put(n.left, 2 * i);
    put(n.right, 2 * i + 1);
  };
  put(root, 1);
  return arr;
}

export function height(n: TNode | null): number {
  return n ? 1 + Math.max(height(n.left), height(n.right)) : 0;
}
export function size(n: TNode | null): number {
  return n ? 1 + size(n.left) + size(n.right) : 0;
}

/* ───────────── red-black properties (slides 210-216) ───────────── */

export interface RbReport {
  rootBlack: boolean;
  redRed: (number | string)[]; // red nodes with a red child
  blackHeight: Map<TNode, number>; // per node, when consistent below it
  unequal: (number | string)[]; // nodes whose two sides have different black-heights
}

/** Checks properties 2, 4 and 5 (1 and 3 hold by construction: every node is red or black, NIL leaves are black). */
export function checkRb(root: TNode | null): RbReport {
  const rep: RbReport = { rootBlack: !root || !root.red, redRed: [], blackHeight: new Map(), unequal: [] };
  const bh = (n: TNode | null): number => {
    if (!n) return 0; // NIL leaf: black-height 0 below it
    if (n.red && (n.left?.red || n.right?.red)) rep.redRed.push(n.key);
    const l = bh(n.left) + (n.left && !n.left.red ? 1 : n.left ? 0 : 1);
    const r = bh(n.right) + (n.right && !n.right.red ? 1 : n.right ? 0 : 1);
    if (l !== r) rep.unequal.push(n.key);
    rep.blackHeight.set(n, Math.max(l, r));
    return Math.max(l, r);
  };
  bh(root);
  return rep;
}

export const rbValid = (r: RbReport) => r.rootBlack && r.redRed.length === 0 && r.unequal.length === 0;

export function cloneTree(n: TNode | null): TNode | null {
  return n ? { ...n, left: cloneTree(n.left), right: cloneTree(n.right) } : null;
}
