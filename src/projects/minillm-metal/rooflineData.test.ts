import { describe, expect, it } from "vitest";
import { CEILINGS, POINTS, RIDGE, peakFor, pointName, roofAt, type Family } from "./rooflineData";

// data/roofline.json is converted from minillm-metal's results/roofline.md; these checks hold it
// to the rules that table was written by (tools/roofline.py), so a conversion error shows here.

describe("the roofline data", () => {
  it("has the 153 points the repository plots, by kernel family", () => {
    expect(POINTS).toHaveLength(153);
    const count = (family: Family) => POINTS.filter((p) => p.family === family).length;
    expect([count("matvec"), count("mma"), count("attention"), count("other")]).toEqual([
      54, 60, 23, 16,
    ]);
    expect(new Set(POINTS.map((p) => p.case)).size).toBe(153);
  });

  it("puts the ridge where the DRAM slope meets the MMA ceiling", () => {
    expect(RIDGE).toBeCloseTo(31.8, 1);
    expect(roofAt(1)).toBeCloseTo(114.43, 2);
    expect(roofAt(1000)).toBe(CEILINGS.mmaGflops);
  });

  it("gives every point the roof tools/roofline.py gives it", () => {
    for (const p of POINTS) {
      // FLOP/byte is printed to two decimals, so the roof is bracketed by that rounding, and
      // the roof itself is printed as a whole number.
      const lo = roofAt(p.intensity - 0.005, peakFor(p)) - 0.5;
      const hi = roofAt(p.intensity + 0.005, peakFor(p)) + 0.5;
      expect(p.roof, p.case).toBeGreaterThanOrEqual(lo);
      expect(p.roof, p.case).toBeLessThanOrEqual(hi);
    }
  });

  it("keeps every point under its roof and its share consistent with it", () => {
    for (const p of POINTS) {
      // tools/roofline.py refuses a row more than 3% above its roof.
      expect(p.gflops, p.case).toBeLessThanOrEqual(p.roof * 1.03);
      expect(Math.abs((100 * p.gflops) / p.roof - p.share), p.case).toBeLessThanOrEqual(1.5);
      expect(p.runs[0], p.case).toBeLessThanOrEqual(p.share);
      expect(p.runs[1], p.case).toBeGreaterThanOrEqual(p.share);
      // ‡ marks runs more than 1.15× apart; the spread is printed to two decimals.
      if (p.unstable) expect(p.spread, p.case).toBeGreaterThanOrEqual(1.15);
      else expect(p.spread, p.case).toBeLessThanOrEqual(1.15);
    }
  });

  it("names points readably", () => {
    const named = (c: string) => {
      const p = POINTS.find((q) => q.case === c);
      if (!p) throw new Error(`no point ${c}`);
      return pointName(p);
    };
    expect(named("decode.qkv.m1.bf16")).toBe("decode qkv, m = 1, BF16");
    expect(named("decode.rmsnorm.m1.f32")).toBe("decode rmsnorm, m = 1");
    expect(named("prefill.attention.ctx512.n512.f32")).toBe(
      "prefill attention, 512 rows over 512 keys",
    );
    expect(named("batch.attention.ctx128.n1.b16.f32")).toBe(
      "batched attention, 16 sequences at context 128",
    );
    expect(named("decode.attention.ctx2048.n1.f32")).toBe("decode attention, context 2048");
  });
});
