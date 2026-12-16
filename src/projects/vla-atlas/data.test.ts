import { describe, expect, it } from "vitest";
import { featured, projectBySlug } from "../../content/projects";
import raw from "./data/results.json";
import { RESULTS, parseResults, pct, pText, stockLevel, type Factor } from "./data";

// data/results.json is copied from the vla-atlas repository (data/SOURCE.md); its camera2 entry is
// written by scripts/vla-atlas-import.ts from that run's analysis.json. These checks pin the
// numbers the page quotes and make sure a bad edit to the file fails here.

function factorById(id: string): Factor {
  const f = RESULTS.factors.find((x) => x.id === id);
  if (!f) throw new Error(`no factor ${id}`);
  return f;
}

const clone = () =>
  JSON.parse(JSON.stringify(raw)) as Record<string, unknown> & {
    factors: Record<string, unknown>[];
    pending: Record<string, unknown>[];
  };

describe("the vla-atlas results", () => {
  it("parses the committed file", () => {
    expect(RESULTS.factors.map((f) => f.id)).toEqual([
      "camera2",
      "camera1",
      "color",
      "wording",
      "lighting",
    ]);
    expect(RESULTS.source.repoPublic).toBe(true);
  });

  it("holds the first camera run's numbers", () => {
    const camera = factorById("camera1");
    const stock = stockLevel(camera.levels);
    const last = camera.levels[camera.levels.length - 1];
    expect([stock.succeeded, stock.n]).toEqual([28, 40]);
    expect([last?.label, last?.succeeded, last?.n]).toEqual(["30°", 15, 40]);
    expect(last?.pHolm).toBeGreaterThan(0.05);
    expect(pText(camera.trend?.p ?? 1)).toBe("0.007");
    expect(camera.trend?.posthoc).toBe(true);
    expect(camera.verdict).toMatch(/not confirmed/);
  });

  it("holds the camera confirmation run's numbers, primary test first", () => {
    const c = factorById("camera2");
    expect(c.confirmation).toEqual({ of: "camera1", confirmed: false });
    expect(c.levels.map((l) => l.label)).toEqual([
      "−30°",
      "−20°",
      "−10°",
      "0°",
      "+10°",
      "+20°",
      "+30°",
    ]);
    expect(c.levels.map((l) => l.succeeded)).toEqual([24, 27, 27, 21, 19, 11, 12]);
    expect(c.levels.every((l) => l.n === 40)).toBe(true);
    const stock = stockLevel(c.levels);
    expect([stock.label, stock.succeeded, pct(stock.rate)]).toEqual(["0°", 21, "52%"]);
    expect(c.trend?.preregistered).toBe(true);
    expect(pText(c.trend?.p ?? 0)).toBe("0.117");
    expect([c.trend?.layoutsFalling, c.trend?.layoutsRising, c.trend?.layoutsFlat]).toEqual([
      14, 5, 1,
    ]);
    expect(pText(Math.min(...c.levels.map((l) => l.pHolm ?? 1)))).toBe("0.178");
    expect(c.directionTrends?.map((d) => [d.direction, pText(d.p)])).toEqual([
      ["positive", "0.006"],
      ["negative", "0.511"],
    ]);
    expect(c.mirror?.map((m) => [m.b, m.a, m.deltaPts, pText(m.pHolm)])).toEqual([
      ["+10°", "−10°", -20, "0.076"],
      ["+20°", "−20°", -40, "0.0007"],
      ["+30°", "−30°", -30, "0.054"],
    ]);
    expect(c.verdict).toMatch(/^Not confirmed\. .*p = 0\.117/);
    expect(c.uncommitted).toMatch(/not yet committed to the repository/);
  });

  it("says on the home page and in the header what results.json says", () => {
    const c = factorById("camera2");
    const [pos, neg] = c.directionTrends ?? [];
    const project = projectBySlug("vla-atlas");
    const pitch = featured.find((f) => f.slug === "vla-atlas")?.pitch ?? "";
    const p = pText(c.trend?.p ?? 0);
    expect(project?.stats[0].value).toBe(`p ${p}`);
    expect(project?.stats[0].label).toMatch(/not confirmed/);
    expect(project?.stats[1].value).toBe(`p ${pText(pos?.pHolm ?? 0)}`);
    expect(project?.stats[1].label).toMatch(/after Holm correction/);
    expect(project?.stats[1].label).toContain(`p ${pText(neg?.p ?? 0)}`);
    expect(project?.stats[1].label).toMatch(/secondary, exploratory/);
    expect(project?.summary).toContain(`did not confirm a camera effect (p = ${p})`);
    expect(project?.summary).toContain(
      `(p = ${pText(pos?.p ?? 0)}, ${pText(pos?.pHolm ?? 0)} after Holm correction)`,
    );
    expect(project?.summary).toContain(`(p = ${pText(neg?.p ?? 0)})`);
    expect(project?.summary).not.toMatch(/Holm-corrected p-values/);
    expect(pitch).toContain(`did not confirm a camera effect (p = ${p})`);
    expect(pitch).toContain(
      `(p = ${pText(pos?.p ?? 0)}, ${pText(pos?.pHolm ?? 0)} after Holm correction)`,
    );
    expect(project?.research?.label).toMatch(/not confirmed/);
  });

  it("rounds an exact half to even, as the repository's tables do", () => {
    expect([0.525, 0.375, 0.475, 0.575, 0.7].map(pct)).toEqual(["52%", "38%", "48%", "57%", "70%"]);
    expect([0.000732, 0.006012, 0.117134, 1].map(pText)).toEqual(["0.0007", "0.006", "0.117", "1"]);
  });

  it("has exactly one stock level per table", () => {
    for (const f of RESULTS.factors)
      expect(f.levels.filter((l) => l.deltaPts === undefined)).toHaveLength(1);
  });

  it("keeps pending items free of numbers", () => {
    expect(RESULTS.pending.map((p) => [p.id, p.status])).toEqual([
      ["camera-confirmation", "done"],
      ["camera-finetune", "scheduled"],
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

  it("accepts a new factor added later", () => {
    const more = clone();
    more.factors.push({ ...(more.factors[0] as object), id: "camera3" });
    expect(parseResults(more).factors).toHaveLength(6);
  });

  it("rejects a confirmation run that does not fit its table or names no factor", () => {
    const mirror = clone();
    const pairs = mirror.factors[0]?.mirror as Record<string, unknown>[];
    (pairs[0] as Record<string, unknown>).a = "−15°";
    expect(() => parseResults(mirror)).toThrow(/two levels/);
    const orphan = clone();
    (orphan.factors[0] as Record<string, unknown>).confirmation = {
      of: "camera9",
      confirmed: false,
    };
    expect(() => parseResults(orphan)).toThrow(/another factor/);
    const counts = clone();
    ((counts.factors[0] as Record<string, unknown>).trend as Record<string, unknown>).layoutsFlat =
      2;
    expect(() => parseResults(counts)).toThrow(/every layout once/);
    const both = clone();
    ((both.factors[0] as Record<string, unknown>).trend as Record<string, unknown>).posthoc = true;
    expect(() => parseResults(both)).toThrow(/posthoc and preregistered/);
  });
});
