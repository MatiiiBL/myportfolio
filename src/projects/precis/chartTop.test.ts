import { describe, expect, it } from "vitest";
import { papersChartTop } from "./chartTop";
import {
  averagePapersPerMinute,
  BENCH_FAULTS,
  BENCH_LIMITS,
  NO_FAULTS,
  papersPerMinute,
  simulate,
  type Sample,
  type Scenario,
} from "./sim/pipeline";

// The page's presets (PipelineSim.tsx): "Rate limits" at each concurrency ceiling, then
// "Overloaded server" and "Injected faults".
const scenarios: [string, Scenario][] = [
  ...[16, 32, 64, 128, 256].map((ceiling): [string, Scenario] => [
    `rate limits, ceiling ${ceiling}`,
    {
      papers: 2000,
      ceiling,
      limits: BENCH_LIMITS,
      overloadAbove: null,
      faults: NO_FAULTS,
      seed: 1,
    },
  ]),
  [
    "overloaded server",
    { papers: 600, ceiling: 64, limits: null, overloadAbove: 24, faults: NO_FAULTS, seed: 2 },
  ],
  [
    "injected faults",
    {
      papers: 500,
      ceiling: 32,
      limits: BENCH_LIMITS,
      overloadAbove: null,
      faults: BENCH_FAULTS,
      seed: 3,
    },
  ],
];

/** The highest value either line of the chart reaches. */
const peak = (samples: Sample[]) =>
  Math.max(...papersPerMinute(samples), ...averagePapersPerMinute(samples));

describe("the papers-per-minute chart's top", () => {
  it.each(scenarios)("is above every value of the run: %s", (_, scenario) => {
    const { samples } = simulate(scenario);
    const top = papersChartTop(samples);
    expect(top).toBeGreaterThan(peak(samples));
    expect(top).toBeCloseTo(peak(samples) * 1.1);
  });

  it.each(scenarios)("stays above the run after a kill, and does not shrink: %s", (_, scenario) => {
    const whole = simulate(scenario).samples;
    for (const killAt of [120, 400]) {
      const killed = simulate({ ...scenario, killAt }).samples;
      const top = papersChartTop(whole, killed);
      expect(top).toBeGreaterThan(peak(killed));
      expect(top).toBeGreaterThanOrEqual(papersChartTop(whole));
    }
  });

  it("leaves room on the axis before the first paper finishes", () => {
    expect(papersChartTop([])).toBeGreaterThan(0);
  });
});
