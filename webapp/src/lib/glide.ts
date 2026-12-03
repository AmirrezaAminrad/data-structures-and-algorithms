// Pure helpers behind useGlide (components/viz.tsx): positions keyed by a stable id, blended over time.

export type Layout = Map<string, number[]>;

/** Matches the CSS --ease-out-quint feel: fast start, long settle. */
export const easeOutQuint = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 5;

/** Positions t of the way from `from` to `to`; ids that `from` lacks appear at their target. */
export function blend(from: Layout, to: Layout, t: number): Layout {
  const out: Layout = new Map();
  for (const [id, b] of to) {
    const a = from.get(id);
    out.set(id, a && a.length === b.length ? b.map((v, k) => a[k] + (v - a[k]) * t) : b);
  }
  return out;
}
