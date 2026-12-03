// Binary search trees (slides 137-156) and AVL trees (port of 04-avl-tree/src/avl.hpp).
// Every operation returns a NEW tree plus the keys it touched, so the page can replay them.
import type { TNode } from "./trees";

export type Key = number;
export interface Step {
  tree: TNode | null;
  path: Key[]; // nodes visited, root first
  focus?: Key; // node the step is about
  note: [string, string]; // [en, fa]
}

const clone = (n: TNode | null): TNode | null => (n ? { ...n, left: clone(n.left), right: clone(n.right) } : null);

export function bstSearch(root: TNode | null, k: Key): Step {
  const path: Key[] = [];
  for (let n = root; n; n = k < (n.key as Key) ? n.left : n.right) {
    path.push(n.key as Key);
    if (n.key === k) return { tree: root, path, focus: k, note: [`found ${k} after ${path.length} comparisons`, `${k} پس از ${path.length} مقایسه پیدا شد`] };
  }
  return { tree: root, path, note: [`${k} is not in the tree (${path.length} comparisons)`, `${k} در درخت نیست (${path.length} مقایسه)`] };
}

export function bstInsert(root: TNode | null, k: Key): Step {
  const path: Key[] = [];
  const ins = (n: TNode | null): TNode => {
    if (!n) return { key: k, left: null, right: null };
    path.push(n.key as Key);
    if (k < (n.key as Key)) return { ...n, left: ins(n.left) };
    if (k > (n.key as Key)) return { ...n, right: ins(n.right) };
    return n;
  };
  if (bstSearch(root, k).focus !== undefined)
    return { tree: root, path: bstSearch(root, k).path, focus: k, note: [`${k} is already present: nothing to do`, `${k} از قبل وجود دارد: کاری لازم نیست`] };
  const tree = ins(root);
  return { tree, path, focus: k, note: [`inserted ${k} as a new leaf`, `${k} به‌عنوان برگ جدید درج شد`] };
}

/** Deletion as on slides 150-153: a leaf is cut, one child is spliced up, two children borrow the in-order successor. */
export function bstDelete(root: TNode | null, k: Key): Step {
  const found = bstSearch(root, k);
  if (found.focus === undefined) return found;
  let note: [string, string] = [`deleted ${k}`, `${k} حذف شد`];
  const del = (n: TNode | null, k: Key): TNode | null => {
    if (!n) return null;
    if (k < (n.key as Key)) return { ...n, left: del(n.left, k) };
    if (k > (n.key as Key)) return { ...n, right: del(n.right, k) };
    if (!n.left || !n.right) {
      const child = n.left ?? n.right;
      if (child && note[0] === `deleted ${k}`) note = [`deleted ${k}: its only child moves up`, `${k} حذف شد: تنها فرزندش جای آن را می‌گیرد`];
      return clone(child);
    }
    let s = n.right;
    while (s.left) s = s.left;
    note = [`${k} has two children: replace it with its in-order successor ${s.key}, then delete ${s.key} from the right subtree`, `${k} دو فرزند دارد: با جانشین میان‌ترتیبش ${s.key} جایگزین می‌شود و سپس ${s.key} از زیردرخت راست حذف می‌شود`];
    return { ...n, key: s.key, right: del(n.right, s.key as Key) };
  };
  return { tree: del(root, k), path: found.path, note };
}

export function bstFromKeys(keys: Key[]): TNode | null {
  let t: TNode | null = null;
  for (const k of keys) t = bstInsert(t, k).tree;
  return t;
}

export function extreme(root: TNode | null, side: "left" | "right"): Key[] {
  const path: Key[] = [];
  for (let n = root; n; n = n[side]) path.push(n.key as Key);
  return path;
}

/* ───────────── AVL ───────────── */

const h = (n: TNode | null) => (n ? n.height! : 0);
const upd = (n: TNode) => {
  n.height = 1 + Math.max(h(n.left), h(n.right));
};
export const balance = (n: TNode) => h(n.left) - h(n.right);

function rotRight(y: TNode): TNode {
  const x = y.left!;
  y.left = x.right;
  upd(y);
  x.right = y;
  upd(x);
  return x;
}
function rotLeft(x: TNode): TNode {
  const y = x.right!;
  x.right = y.left;
  upd(x);
  y.left = x;
  upd(y);
  return y;
}

/** AVL insert/delete recording a snapshot after every rotation, like avl_visualizer.cpp. */
export class Avl {
  root: TNode | null = null;
  rotations = 0;
  private steps: Step[] = [];
  private path: Key[] = [];

  private snap(note: [string, string], focus?: Key) {
    this.steps.push({ tree: clone(this.root), path: [...this.path], focus, note });
  }

  private rebalance(n: TNode): TNode {
    upd(n);
    const b = balance(n);
    if (b > 1 || b < -1) {
      const heavy = b > 1 ? n.left! : n.right!;
      const double = b > 1 ? balance(heavy) < 0 : balance(heavy) > 0;
      // named by the rotations performed, as on slide 179: LL = left rotation, RR = right, LR = left then right
      const kind = b > 1 ? (double ? "LR" : "RR") : double ? "RL" : "LL";
      const at = n.key as Key;
      if (b > 1) {
        if (double) n.left = rotLeft(n.left!);
        n = rotRight(n);
      } else {
        if (double) n.right = rotRight(n.right!);
        n = rotLeft(n);
      }
      this.rotations += double ? 2 : 1;
      this.pending.push({ kind, at, top: n.key as Key });
    }
    return n;
  }
  private pending: { kind: string; at: Key; top: Key }[] = [];

  private flushRotations() {
    for (const r of this.pending)
      this.snap(
        [`${r.kind} rotation at ${r.at}: ${r.kind[0] !== r.kind[1] ? "double" : "single"} rotation, ${r.top} is the new subtree root`,
         `چرخش ${r.kind} در گره ${r.at}: چرخش ${r.kind[0] !== r.kind[1] ? "دوگانه" : "ساده"}، ${r.top} ریشهٔ جدید زیردرخت است`],
        r.top,
      );
    this.pending = [];
  }

  insert(k: Key): Step[] {
    this.steps = [];
    this.path = [];
    let grew = false;
    const ins = (n: TNode | null): TNode => {
      if (!n) {
        grew = true;
        return { key: k, left: null, right: null, height: 1 };
      }
      this.path.push(n.key as Key);
      if (k < (n.key as Key)) n.left = ins(n.left);
      else if (k > (n.key as Key)) n.right = ins(n.right);
      else return n;
      return grew ? this.rebalance(n) : n;
    };
    // run once without rotations to show the plain BST insert, then the real one
    const before = clone(this.root);
    this.root = ins(this.root);
    if (!grew) {
      this.snap([`${k} is already present: nothing to do`, `${k} از قبل وجود دارد: کاری لازم نیست`], k);
      return this.steps;
    }
    const rots = this.pending.length;
    const after = this.root;
    if (rots) {
      // show the unbalanced intermediate tree first: plain BST insert into the old tree
      this.root = before;
      const plain = (n: TNode | null): TNode => {
        if (!n) return { key: k, left: null, right: null, height: 1 };
        if (k < (n.key as Key)) n.left = plain(n.left);
        else n.right = plain(n.right);
        upd(n);
        return n;
      };
      this.root = plain(this.root);
      this.snap([`inserted ${k} as a leaf: now some balance factor is ±2`, `${k} به‌صورت برگ درج شد: اکنون ضریب توازن یک گره ±۲ است`], k);
      this.root = after;
      this.flushRotations();
    } else this.snap([`inserted ${k}: every balance factor is still −1, 0 or +1`, `${k} درج شد: همهٔ ضرایب توازن هنوز −۱، ۰ یا +۱ هستند`], k);
    return this.steps;
  }

  erase(k: Key): Step[] {
    this.steps = [];
    this.path = [];
    let removed = false;
    const del = (n: TNode | null, k: Key): TNode | null => {
      if (!n) return null;
      this.path.push(n.key as Key);
      if (k < (n.key as Key)) n.left = del(n.left, k);
      else if (k > (n.key as Key)) n.right = del(n.right, k);
      else {
        if (!n.left || !n.right) {
          removed = true;
          return n.left ?? n.right;
        }
        let s = n.right;
        while (s.left) s = s.left;
        this.snap([`${n.key} has two children: copy in its successor ${s.key}`, `${n.key} دو فرزند دارد: جانشینش ${s.key} جای آن کپی می‌شود`], n.key as Key);
        n.key = s.key;
        n.right = del(n.right, s.key as Key);
      }
      return removed ? this.rebalance(n) : n;
    };
    this.root = del(this.root, k);
    if (!removed) this.snap([`${k} is not in the tree`, `${k} در درخت نیست`]);
    else {
      this.snap([`deleted ${k}`, `${k} حذف شد`]);
      if (this.pending.length) this.flushRotations();
    }
    return this.steps;
  }

  /** Throws if a BST or AVL invariant is broken (mirrors check_invariants()). */
  check() {
    const go = (n: TNode | null, lo: number, hi: number): number => {
      if (!n) return 0;
      const k = n.key as Key;
      if (!(k > lo && k < hi)) throw new Error(`order violated at ${k}`);
      const l = go(n.left, lo, k), r = go(n.right, k, hi);
      if (n.height !== 1 + Math.max(l, r)) throw new Error(`stale height at ${k}`);
      if (Math.abs(l - r) > 1) throw new Error(`unbalanced at ${k}`);
      return n.height!;
    };
    go(this.root, -Infinity, Infinity);
  }
}
