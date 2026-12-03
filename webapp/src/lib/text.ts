// String algorithms from the projects: edit distance (02), trie autocomplete + spell-check (08), Huffman codes (09).

/* ───────────── edit distance (02-dp-edit-distance) ───────────── */

export type EditOp = { op: "keep" | "sub" | "ins" | "del"; a?: string; b?: string };

/** Full Levenshtein table D[i][j] = distance between a[0..i) and b[0..j), plus one optimal edit script. */
export function editTable(a: string, b: string): { d: number[][]; ops: EditOp[]; path: [number, number][] } {
  const A = [...a], B = [...b], m = A.length, n = B.length;
  const d = Array.from({ length: m + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (A[i - 1] === B[j - 1] ? 0 : 1));
  const ops: EditOp[] = [], path: [number, number][] = [[m, n]];
  for (let i = m, j = n; i > 0 || j > 0; ) {
    if (i > 0 && j > 0 && d[i][j] === d[i - 1][j - 1] + (A[i - 1] === B[j - 1] ? 0 : 1)) {
      ops.push({ op: A[i - 1] === B[j - 1] ? "keep" : "sub", a: A[i - 1], b: B[j - 1] });
      i--, j--;
    } else if (i > 0 && d[i][j] === d[i - 1][j] + 1) {
      ops.push({ op: "del", a: A[i - 1] });
      i--;
    } else {
      ops.push({ op: "ins", b: B[j - 1] });
      j--;
    }
    path.push([i, j]);
  }
  return { d, ops: ops.reverse(), path };
}

/* ───────────── trie + bounded Levenshtein (08-autocomplete-spellcheck) ───────────── */

interface TrieNode {
  kids: Map<string, TrieNode>;
  rank: number; // >= 0 <=> a word ends here
}

export class Dictionary {
  root: TrieNode = { kids: new Map(), rank: -1 };
  words: { w: string; rank: number }[] = [];

  /** One word per line, most frequent first; a duplicate keeps its first (more frequent) rank. */
  static fromText(text: string): Dictionary {
    const d = new Dictionary();
    text.split("\n").forEach((line, rank) => {
      const w = line.trim();
      if (!w) return;
      let n = d.root;
      for (const ch of w) {
        if (!n.kids.has(ch)) n.kids.set(ch, { kids: new Map(), rank: -1 });
        n = n.kids.get(ch)!;
      }
      if (n.rank < 0) {
        n.rank = rank;
        d.words.push({ w, rank });
      }
    });
    return d;
  }

  find(prefix: string): TrieNode | null {
    let n: TrieNode | undefined = this.root;
    for (const ch of prefix) if (!(n = n.kids.get(ch))) return null;
    return n;
  }

  withPrefix(prefix: string): { w: string; rank: number }[] {
    const out: { w: string; rank: number }[] = [], start = this.find(prefix);
    const walk = (n: TrieNode, acc: string) => {
      if (n.rank >= 0) out.push({ w: acc, rank: n.rank });
      for (const [c, k] of [...n.kids].sort(([x], [y]) => (x < y ? -1 : 1))) walk(k, acc + c);
    };
    if (start) walk(start, prefix);
    return out;
  }

  /** Nodes on the path spelled by `prefix` (for drawing the trie walk). */
  pathNodes(prefix: string): number {
    let n: TrieNode | undefined = this.root, k = 0;
    for (const ch of prefix) {
      if (!(n = n.kids.get(ch))) break;
      k++;
    }
    return k;
  }
}

/** Exact distance if <= maxD, else maxD + 1. Two prunes: the length filter and early abandon on a row minimum. */
export function levenshteinBounded(a: string, b: string, maxD: number): number {
  if (a === b) return 0;
  const A = [...a], B = [...b], m = A.length, n = B.length;
  if (Math.abs(m - n) > maxD) return maxD + 1;
  let prev = Array.from({ length: n + 1 }, (_, j) => j), cur = new Array(n + 1).fill(0);
  for (let i = 1; i <= m; i++) {
    cur[0] = i;
    let rowMin = i;
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (A[i - 1] === B[j - 1] ? 0 : 1));
      rowMin = Math.min(rowMin, cur[j]);
    }
    if (rowMin > maxD) return maxD + 1;
    [prev, cur] = [cur, prev];
  }
  return prev[n] <= maxD ? prev[n] : maxD + 1;
}

export interface Suggestion {
  status: "empty" | "correct" | "prefix" | "unknown";
  items: string[];
  corrections: { w: string; dist: number; rank: number }[];
  matches: number;
}

/** Ranked by frequency, tie-broken by distance: "teh" → "the" beats 1-edit rare words (see autocomplete.hpp). */
export function suggest(d: Dictionary, query: string, k = 8, maxCorr = 3, maxD = 2): Suggestion {
  const q = query.trim().toLowerCase();
  if (!q) return { status: "empty", items: [], corrections: [], matches: 0 };
  const node = d.find(q), exact = !!node && node.rank >= 0;
  const all = d.withPrefix(q);
  const items = [...all].sort((x, y) => x.rank - y.rank).slice(0, k).map((x) => x.w);
  let corrections: Suggestion["corrections"] = [];
  if (!exact) {
    for (const { w, rank } of d.words) {
      if (Math.abs(w.length - q.length) > maxD) continue;
      const dist = levenshteinBounded(q, w, maxD);
      if (dist <= maxD) corrections.push({ w, dist, rank });
    }
    corrections = corrections.sort((x, y) => x.rank - y.rank || x.dist - y.dist).slice(0, maxCorr);
  }
  return { status: exact ? "correct" : items.length ? "prefix" : "unknown", items, corrections, matches: all.length };
}

/* ───────────── Huffman codes (09-huffman-compressor) ───────────── */

export interface HNode {
  sym?: string;
  freq: number;
  left?: HNode;
  right?: HNode;
  id: number;
}

export interface HuffmanResult {
  root: HNode | null;
  freq: Map<string, number>;
  lengths: Map<string, number>;
  codes: Map<string, string>; // canonical codes
  bits: number; // encoded size
  merges: [HNode, HNode, HNode][]; // (a, b, parent) in merge order
}

/** Greedy merge of the two least frequent trees (ties by creation order), then canonical codes from the lengths. */
export function huffman(text: string): HuffmanResult {
  const freq = new Map<string, number>();
  for (const ch of text) freq.set(ch, (freq.get(ch) ?? 0) + 1);
  return huffmanFromWeights([...freq].sort(([a], [b]) => (a < b ? -1 : 1)));
}

/** Same greedy, from a weight table in the given order (the slides' exercises). The smaller tree becomes the left child. */
export function huffmanFromWeights(weights: [string, number][]): HuffmanResult {
  const freq = new Map(weights);
  let id = 0;
  const pool: HNode[] = weights.map(([sym, f]) => ({ sym, freq: f, id: id++ }));
  const merges: [HNode, HNode, HNode][] = [];
  const take = () => {
    let m = 0;
    for (let i = 1; i < pool.length; i++) if (pool[i].freq < pool[m].freq || (pool[i].freq === pool[m].freq && pool[i].id < pool[m].id)) m = i;
    return pool.splice(m, 1)[0];
  };
  while (pool.length > 1) {
    const a = take(), b = take();
    const p: HNode = { freq: a.freq + b.freq, left: a, right: b, id: id++ };
    merges.push([a, b, p]);
    pool.push(p);
  }
  const root = pool[0] ?? null;
  const lengths = new Map<string, number>();
  const walk = (n: HNode, d: number) => {
    if (n.sym !== undefined) lengths.set(n.sym, Math.max(1, d)); // a lone symbol still needs one bit
    else {
      walk(n.left!, d + 1);
      walk(n.right!, d + 1);
    }
  };
  if (root) walk(root, 0);
  // canonical: sort by (length, symbol), count upward, shift left when the length grows
  const codes = new Map<string, string>();
  let code = 0, prevLen = 0;
  for (const [s, len] of [...lengths].sort(([a, x], [b, y]) => x - y || (a < b ? -1 : 1))) {
    code <<= len - prevLen;
    codes.set(s, code.toString(2).padStart(len, "0"));
    code++;
    prevLen = len;
  }
  let bits = 0;
  for (const [s, f] of freq) bits += f * lengths.get(s)!;
  return { root, freq, lengths, codes, bits, merges };
}

/** Codes read off the tree as on the slides: a left edge is 0, a right edge is 1. */
export function treeCodes(root: HNode | null): Map<string, string> {
  const codes = new Map<string, string>();
  const walk = (n: HNode, path: string): void => {
    if (n.sym !== undefined) codes.set(n.sym, path || "0"); // a lone symbol still needs one bit
    else {
      walk(n.left!, path + "0");
      walk(n.right!, path + "1");
    }
  };
  if (root) walk(root, "");
  return codes;
}

export function huffmanDecode(bits: string, codes: Map<string, string>): string {
  const rev = new Map([...codes].map(([s, c]) => [c, s]));
  let out = "", cur = "";
  for (const b of bits) {
    cur += b;
    const s = rev.get(cur);
    if (s !== undefined) {
      out += s;
      cur = "";
    }
  }
  if (cur) throw new Error("trailing bits");
  return out;
}
