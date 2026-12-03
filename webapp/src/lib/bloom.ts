// Bloom filter (05-bloom-filter). The C++ project hashes with its own BLAKE2b; here two
// 32-bit FNV-1a variants feed double hashing (h1 + i·h2 mod m), which is enough for a demo.

function fnv1a(s: string, seed: number): number {
  let h = seed >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  // final avalanche (murmur3 fmix32) so nearby strings spread out
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

export class Bloom {
  bits: Uint8Array;
  m: number;
  k: number;
  n = 0;
  constructor(m: number, k: number) {
    this.m = m;
    this.k = k;
    this.bits = new Uint8Array(m);
  }
  positions(s: string): number[] {
    const h1 = fnv1a(s, 2166136261), h2 = (fnv1a(s, 0x9747b28c) | 1) >>> 0; // `| 1` alone would make it a negative int32
    return Array.from({ length: this.k }, (_, i) => (h1 + i * h2) % this.m);
  }
  add(s: string) {
    for (const p of this.positions(s)) this.bits[p] = 1;
    this.n++;
  }
  /** false = definitely absent; true = probably present. */
  has(s: string): boolean {
    return this.positions(s).every((p) => this.bits[p] === 1);
  }
  fill(): number {
    return this.bits.reduce((a, b) => a + b, 0) / this.m;
  }
}

/** Expected false-positive rate after n insertions: (1 − e^(−kn/m))^k. */
export const fpTheory = (m: number, n: number, k: number) => (1 - Math.exp((-k * n) / m)) ** k;
export const kOptimal = (m: number, n: number) => Math.max(1, Math.round((m / n) * Math.LN2));

/** Insert n keys, probe `probes` keys never inserted, return the measured false-positive rate. */
export function measureFp(m: number, k: number, n: number, probes = 2000): number {
  const b = new Bloom(m, k);
  for (let i = 0; i < n; i++) b.add(`key-${i}`);
  let fp = 0;
  for (let i = 0; i < probes; i++) if (b.has(`probe-${i}`)) fp++;
  return fp / probes;
}
