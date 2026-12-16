/**
 * Holm's step-down adjustment of a family of p-values, returned in the order given: the smallest
 * p is multiplied by the family's size, the next by one less, and so on, each kept at least as
 * large as the one before it and at most 1.
 */
export function holm(ps: number[]): number[] {
  const order = ps.map((p, i) => ({ p, i })).sort((a, b) => a.p - b.p);
  const out = new Array<number>(ps.length).fill(1);
  let running = 0;
  order.forEach(({ p, i }, rank) => {
    running = Math.max(running, Math.min(1, (ps.length - rank) * p));
    out[i] = running;
  });
  return out;
}
