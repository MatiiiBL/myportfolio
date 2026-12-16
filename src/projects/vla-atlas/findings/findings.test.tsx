// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import raw from "./data/quantisation.json";
import { QUANTISATION, parseQuantisation } from "./quantisation";
import { holm } from "../stats";
import { RESULTS, pct, pText, stockLevel } from "../data";
import Page from "./Page";

// The findings page reads its camera and lighting numbers from ../data/results.json and keeps
// the quantisation results as slots in data/quantisation.json while that study is blinded. These
// checks pin both, and make sure no number can reach the slots before the study is unblinded.

const clone = () =>
  JSON.parse(JSON.stringify(raw)) as Record<string, unknown> & {
    tests: Record<string, unknown>[];
    rates: Record<string, unknown>[];
  };

const finalResult = {
  deltaPts: -12.5,
  deltaCi: [-25, 0.5],
  p: 0.04,
  pHolm: 0.08,
  logitAgrees: true,
  decision: "not significant",
  scaleNote: false,
  floorStop: false,
  layouts: 40,
  blocks: 120,
};

describe("Holm's adjustment", () => {
  it("multiplies the smallest p by the family's size and keeps the order", () => {
    expect(holm([0.006012, 0.511475])).toEqual([0.012024, 0.511475]);
    const [a, b, c] = holm([0.5, 0.01, 0.03]);
    expect(a).toBeCloseTo(0.5, 12);
    expect(b).toBeCloseTo(0.03, 12);
    expect(c).toBeCloseTo(0.06, 12);
    // Never above 1, and never below an adjusted p that came before it.
    expect(holm([0.6, 0.7])).toEqual([1, 1]);
  });

  it("gives the camera confirmation run's direction trends the README's Holm values", () => {
    const camera = RESULTS.factors.find((f) => f.id === "camera2");
    const trends = ["positive", "negative"].map((d) =>
      camera?.directionTrends?.find((t) => t.direction === d),
    );
    // README.md:539-541 at 0dcc53b: "p = 0.006; Holm 0.012 over the two directions", "Holm 0.51".
    expect(trends.map((t) => pText(t?.pHolm ?? 1))).toEqual(["0.012", "0.511"]);
    expect(holm(trends.map((t) => t?.p ?? 1))).toEqual(trends.map((t) => t?.pHolm));
  });
});

describe("the 4-layout lighting run", () => {
  it("holds the numbers of results/lighting2-5x4x8/analysis.json", () => {
    const lighting = RESULTS.factors.find((f) => f.id === "lighting");
    const run = lighting?.earlierRun;
    expect(run?.run).toBe("lighting2-5x4x8");
    expect(run?.levels?.map((l) => `${l.label} ${l.succeeded}/${l.n}`)).toEqual([
      "0.15x 23/32",
      "0.35x 18/32",
      "0.6x 16/32",
      "1x 14/32",
      "1.6x 9/32",
    ]);
    expect(run?.levels?.map((l) => pct(l.rate))).toEqual(["72%", "56%", "50%", "44%", "28%"]);
    expect(run?.levels && stockLevel(run.levels).label).toBe("1x");
    expect(run?.trend).toMatchObject({ p: 0.125, layoutsFalling: 4, posthoc: true });
  });
});

describe("the quantisation slots", () => {
  it("are all empty while the study is blinded", () => {
    expect(QUANTISATION.status).toBe("blinded");
    expect(QUANTISATION.tests.map((t) => t.id)).toEqual(["H1a", "H1b", "H2a", "H2b", "H2c"]);
    expect(QUANTISATION.tests.every((t) => t.result === null)).toBe(true);
    expect(QUANTISATION.rates).toHaveLength(QUANTISATION.arms.length * QUANTISATION.levels.length);
    expect(QUANTISATION.rates.every((r) => r.result === null)).toBe(true);
  });

  it("refuses any result while the study is blinded", () => {
    const withTest = clone();
    (withTest.tests[0] as Record<string, unknown>).result = finalResult;
    expect(() => parseQuantisation(withTest)).toThrow(/must be null while the study is blinded/);
    const withRate = clone();
    (withRate.rates[0] as Record<string, unknown>).result = {
      succeeded: 1,
      n: 2,
      rate: 0.5,
      ci: [0.1, 0.9],
    };
    expect(() => parseQuantisation(withRate)).toThrow(/must be null while the study is blinded/);
  });

  it("refuses a key it does not know, so no stray number ships in the bundle", () => {
    const onTest = clone();
    (onTest.tests[0] as Record<string, unknown>).deltaPts = -12;
    expect(() => parseQuantisation(onTest)).toThrow(/tests\[0\] has unknown key "deltaPts"/);
    const atRoot = clone() as Record<string, unknown>;
    atRoot.interim = { int8: 0.4 };
    expect(() => parseQuantisation(atRoot)).toThrow(/\(root\) has unknown key "interim"/);
    const onRate = clone();
    (onRate.rates[0] as Record<string, unknown>).n = 40;
    expect(() => parseQuantisation(onRate)).toThrow(/rates\[0\] has unknown key "n"/);
  });

  it("takes the final numbers once the status is final, and checks them", () => {
    const final = clone();
    final.status = "final";
    for (const t of final.tests) t.result = finalResult;
    for (const r of final.rates) r.result = { succeeded: 20, n: 40, rate: 0.5, ci: [0.35, 0.65] };
    const parsed = parseQuantisation(final);
    expect(parsed.tests[0]?.result?.decision).toBe("not significant");
    expect(parsed.rates[0]?.result?.n).toBe(40);

    const empty = clone();
    empty.status = "final";
    expect(() => parseQuantisation(empty)).toThrow(/needs a result/);
    const bad = clone();
    bad.status = "final";
    for (const t of bad.tests) t.result = { ...finalResult, decision: "maybe" };
    expect(() => parseQuantisation(bad)).toThrow(/decision must be one of/);

    // A final file needs every arm at every level once, and a rate's interval must contain it.
    const gap = clone();
    gap.status = "final";
    for (const t of gap.tests) t.result = finalResult;
    for (const r of gap.rates) r.result = { succeeded: 20, n: 40, rate: 0.5, ci: [0.35, 0.65] };
    gap.rates = gap.rates.slice(1);
    expect(() => parseQuantisation(gap)).toThrow(/rates has no entry for ref at stock/);
    const outside = clone();
    outside.status = "final";
    for (const t of outside.tests) t.result = finalResult;
    for (const r of outside.rates) r.result = { succeeded: 20, n: 40, rate: 0.5, ci: [0.1, 0.4] };
    expect(() => parseQuantisation(outside)).toThrow(/ci must contain the rate/);
  });
});

describe("the findings page", () => {
  it("renders the findings, the design and a results section of pending slots", () => {
    render(
      <MemoryRouter>
        <Page />
      </MemoryRouter>,
    );
    const results = screen.getByRole("region", { name: "Quantisation results: coming Dec 2026" });
    const tables = within(results).getAllByRole("table");
    expect(tables).toHaveLength(2);
    for (const table of tables) {
      const cells = within(table).getAllByRole("cell");
      expect(cells.length).toBeGreaterThan(0);
      for (const cell of cells) {
        // Family names are words; every result cell reads "pending" and holds no digit.
        if (/^(primary|secondary)$/.test(cell.textContent ?? "")) continue;
        expect(cell.textContent).toBe("pending");
      }
    }
    expect(screen.getByText("A confirmation run did not confirm it.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Limits" })).toBeInTheDocument();
  });
});
