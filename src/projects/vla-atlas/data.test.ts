import { describe, expect, it } from "vitest";
import raw from "./data/results.json";
import { RESULTS, parseResults, pText, stockLevel } from "./data";

// data/results.json is copied from the private vla-atlas repository (data/SOURCE.md). These
// checks pin the numbers the page quotes and make sure a bad edit to the file fails here.

const clone = () =>
  JSON.parse(JSON.stringify(raw)) as Record<string, unknown> & {
    factors: Record<string, unknown>[];
    pending: Record<string, unknown>[];
  };

describe("the vla-atlas results", () => {
  it("parses the committed file", () => {
    expect(RESULTS.factors.map((f) => f.id)).toEqual(["camera", "colour", "wording", "lighting"]);
    expect(RESULTS.source.repoPublic).toBe(false);
  });

  it("holds the camera numbers the brief quotes", () => {
    const camera = RESULTS.factors.find((f) => f.id === "camera");
    expect(camera).toBeDefined();
    if (!camera) return;
    const stock = stockLevel(camera.levels);
    const last = camera.levels[camera.levels.length - 1];
    expect([stock.succeeded, stock.n]).toEqual([28, 40]);
    expect([last?.label, last?.succeeded, last?.n]).toEqual(["30°", 15, 40]);
    expect(last?.pHolm).toBeGreaterThan(0.05);
    expect(pText(camera.trend?.p ?? 1)).toBe("0.007");
    expect(camera.trend?.posthoc).toBe(true);
  });

  it("has exactly one stock level per table", () => {
    for (const f of RESULTS.factors)
      expect(f.levels.filter((l) => l.deltaPts === undefined)).toHaveLength(1);
  });

  it("keeps pending items free of numbers", () => {
    expect(RESULTS.pending.map((p) => [p.id, p.status])).toEqual([
      ["camera-confirmation", "pending"],
      ["camera-finetune", "pending"],
    ]);
    const bad = clone();
    (bad.pending[0] as Record<string, unknown>).successRate = 0.5;
    expect(() => parseResults(bad)).toThrow(/pending/);
  });

  it("rejects a rate that does not match its counts", () => {
    const bad = clone();
    const levels = bad.factors[0]?.levels as Record<string, unknown>[];
    (levels[0] as Record<string, unknown>).rate = 0.9;
    expect(() => parseResults(bad)).toThrow(/succeeded \/ n/);
  });

  it("rejects a short commit and a missing field", () => {
    const short = clone();
    (short.source as Record<string, unknown>).commit = "0cb46c6";
    expect(() => parseResults(short)).toThrow(/40-character/);
    const missing = clone();
    delete missing.factors[0]?.verdict;
    expect(() => parseResults(missing)).toThrow(/verdict/);
  });

  it("accepts a new factor added later, as the confirmation run will be", () => {
    const more = clone();
    more.factors.push({ ...(more.factors[0] as object), id: "camera-confirmation" });
    expect(parseResults(more).factors).toHaveLength(5);
  });
});
