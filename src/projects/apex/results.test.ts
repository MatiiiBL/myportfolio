import { describe, expect, it } from "vitest";
import results from "./data/results.json";

// These tests check results.json against itself (the baseline means match the per-track table)
// and against two claims the captions type in: the MPC is the tightest module against its budget,
// and recall at four times the noise rounds to 80%. They do not read Page.tsx; its other caption
// figures are typed there next to their source links.
const mean = (xs: number[]) => xs.reduce((sum, x) => sum + x, 0) / xs.length;

describe("the evaluation results", () => {
  it("the baseline's lap times are the means of the per-track table", () => {
    const [stack] = results.baseline;
    expect(results.tracks).toHaveLength(11);
    expect(mean(results.tracks.map((t) => t.lap1))).toBeCloseTo(stack?.lap1 ?? NaN, 2);
    expect(mean(results.tracks.map((t) => t.racingLap))).toBeCloseTo(stack?.racingLap ?? NaN, 1);
  });

  it("the MPC comes first and is the tightest module against its budget", () => {
    const [mpc, ...rest] = results.compute;
    expect(mpc?.work).toMatch(/^MPC/);
    const factor = (c: { p99Us: number; budgetUs: number }) => c.budgetUs / c.p99Us;
    for (const c of rest) expect(factor(c)).toBeGreaterThan(factor(mpc ?? c));
    for (const c of results.compute) expect(c.p99Us).toBeLessThan(c.budgetUs);
  });

  it("every noise level completes, and recall at four times the noise is 80%", () => {
    for (const n of results.noise) expect(n.completed).toBe("12/12");
    const worst = results.noise.find((n) => n.scale === 4);
    expect(((worst?.recall ?? NaN) * 100).toFixed(0)).toBe("80");
  });
});
