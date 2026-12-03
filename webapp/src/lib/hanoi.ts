// Tower of Hanoi three ways (port of 10-tower-of-hanoi/src/hanoi.hpp). Pegs are 0, 1, 2.
export type Move = [number, number];

export function hanoiRecursive(n: number, src = 0, dst = 2, aux = 1): Move[] {
  const out: Move[] = [];
  const solve = (k: number, s: number, d: number, a: number) => {
    if (k === 0) return;
    solve(k - 1, s, a, d);
    out.push([s, d]);
    solve(k - 1, a, d, s);
  };
  solve(n, src, dst, aux);
  return out;
}

/** The same recursion with an explicit stack: phase 0 expands, phase 1 emits disk k's move. */
export function hanoiStack(n: number, src = 0, dst = 2, aux = 1): Move[] {
  const out: Move[] = [];
  const st: [number, number, number, number, number][] = [[n, src, dst, aux, 0]];
  while (st.length) {
    const [k, s, d, a, phase] = st.pop()!;
    if (k === 0) continue;
    if (phase === 1) out.push([s, d]);
    else st.push([k - 1, a, d, s, 0], [k, s, d, a, 1], [k - 1, s, a, d, 0]);
  }
  return out;
}

/** Closed form: step i moves disk = trailing zeros of i, + 1; odd disks cycle one way, even disks the other. */
export function hanoiBinary(n: number, src = 0, dst = 2): Move[] {
  const out: Move[] = [], peg = new Array(n + 1).fill(src);
  const toward = (dst - src + 3) % 3 === 1 ? 1 : -1;
  const d1 = n % 2 ? toward : -toward;
  for (let i = 1; i < 2 ** n; i++) {
    const disk = 31 - Math.clz32(i & -i) + 1;
    const delta = disk % 2 ? d1 : -d1;
    const to = (((peg[disk] + delta) % 3) + 3) % 3;
    out.push([peg[disk], to]);
    peg[disk] = to;
  }
  return out;
}

/** Peg contents (bottom first) after the first `steps` moves; throws on an illegal move. */
export function pegsAfter(n: number, moves: Move[], steps: number): number[][] {
  const pegs: number[][] = [Array.from({ length: n }, (_, i) => n - i), [], []];
  for (let s = 0; s < steps; s++) {
    const [f, t] = moves[s];
    const d = pegs[f].pop();
    if (d === undefined || (pegs[t].length && pegs[t].at(-1)! < d)) throw new Error(`illegal move ${s + 1}`);
    pegs[t].push(d);
  }
  return pegs;
}
