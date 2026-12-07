import { describe, expect, it } from "vitest";
import strategy from "./data/strategy.json";

// The race-strategy prose on the page quotes these numbers; they must follow from the data.
const percent = (a: number, b: number) => (100 * (a - b)) / b;

describe("the race-strategy runs", () => {
  it("lap times add up to each run's total", () => {
    const mixed = strategy.s1.find((row) => row.track === "mixed");
    const { mixedLaps } = strategy;
    for (const [laps, total] of [
      [mixedLaps.noStrategy, mixed?.noStrategy.totalS],
      [mixedLaps.constant, mixed?.constant.totalS],
      [mixedLaps.plan, mixed?.plan.totalS],
    ] as const) {
      expect(laps).toHaveLength(10);
      expect(laps.reduce((sum, t) => sum + t, 0)).toBeCloseTo(total ?? NaN, 1);
    }
    expect(new Set([mixedLaps.noStrategy[0], mixedLaps.constant[0], mixedLaps.plan[0]]).size).toBe(
      1,
    );
    expect(mixedLaps.planGripFactors).toEqual(mixed?.plan.gripFactors);
  });

  it("the plan beats the constant pace by 3.2 to 4.9%", () => {
    const gains = strategy.s1.map((r) => percent(r.plan.totalS, r.constant.totalS));
    expect(Math.min(...gains.map((g) => -g)).toFixed(1)).toBe("3.2");
    expect(Math.max(...gains.map((g) => -g)).toFixed(1)).toBe("4.9");
    for (const r of strategy.s1) {
      expect(new Set(r.constant.gripFactors)).toEqual(new Set([0.55]));
      expect(r.plan.gripFactors[0]).toBe(0.55);
      expect(Math.max(...r.plan.gripFactors)).toBe(0.65);
    }
  });

  it("the car with no strategy is fastest on every track, by 15.32 to 17.35 s", () => {
    const behind = strategy.s1.map((r) => r.plan.totalS - r.noStrategy.totalS);
    expect(Math.min(...behind).toFixed(2)).toBe("15.32");
    expect(Math.max(...behind).toFixed(2)).toBe("17.35");
  });

  it("the energy-limited variant: 8.17 to 8.20 s faster for 32.2 Wh more, under 600 Wh", () => {
    const { constant, plan, budgetWh } = strategy.s2;
    expect(plan).toHaveLength(3);
    const gains = plan.map((p, i) => (constant[i]?.totalS ?? NaN) - p.totalS);
    expect(Math.min(...gains).toFixed(2)).toBe("8.17");
    expect(Math.max(...gains).toFixed(2)).toBe("8.20");
    for (const [i, p] of plan.entries()) {
      expect((p.energyWh - (constant[i]?.energyWh ?? NaN)).toFixed(1)).toBe("32.2");
    }
    const used = [...constant, ...plan].map((r) => r.energyWh);
    expect(Math.max(...used)).toBeLessThan(600);
    const mixed = strategy.s1.find((row) => row.track === "mixed");
    expect(budgetWh / (mixed?.noStrategy.energyWh ?? NaN)).toBeCloseTo(0.8, 3);
  });
});
