import { describe, expect, it } from "vitest";
import perf from "./data/perf-2026-12-06.json";
import { PERF_GROUPS, claim, excludesOne, pairsWon, perfRow, range } from "./perf";

// The page may state a difference only where the paired run's 95% CI excludes 1.0
// (bench/results/perf-2026-12-06.md, "Headline"); these tests hold the page's rows to that.

const items = PERF_GROUPS.flatMap((g) => g.items);

describe("the paired run of 2026-12-06", () => {
  it("shows every configuration of summary.csv exactly once", () => {
    expect(perf.rows).toHaveLength(14);
    expect(items.map((i) => i.row.config).sort()).toEqual(perf.rows.map((r) => r.config).sort());
    for (const row of perf.rows) expect(row.n).toBe(40);
  });

  it("states a ratio or a range only where the CI excludes 1.0", () => {
    for (const item of items) {
      expect(excludesOne(item.row), item.row.config).toBe(item.show !== "none");
    }
    expect(items.filter((i) => i.show === "none").map((i) => i.row.config)).toEqual([
      "model_decode_p128_t4_control",
    ]);
  });

  it("quotes the wide ctx-4096, 10-thread decode row as a range", () => {
    const row = perfRow("op_decode_c4096_t10");
    expect(items.find((i) => i.row === row)?.show).toBe("range");
    expect(range(row)).toBe("1.225× to 1.359×");
  });

  it("keeps the 1-thread whole-model decode slowdown", () => {
    const row = perfRow("model_decode_p2048_t1");
    expect(row.ciHi).toBeLessThan(1);
    expect(claim(row)).toBe("0.981× [0.969, 0.995]");
    expect(pairsWon(row)).toBe(13);
  });

  it("labels the bf16-KV rows as a comparison inside the new build", () => {
    const group = PERF_GROUPS.find((g) => g.items.some((i) => i.row.config.startsWith("cli_")));
    expect(group?.items.every((i) => i.row.config.startsWith("cli_kvbf16_vs_f32"))).toBe(true);
    expect(group?.title).toContain("new build only");
    expect(group?.ratio).not.toContain("base");
  });

  it("prints the report's three decimals, which agree with the CSV's four", () => {
    for (const row of perf.rows) {
      const { median, ciLo, ciHi } = row.table;
      expect(Math.abs(Number(median) - row.median), row.config).toBeLessThanOrEqual(0.00051);
      expect(Math.abs(Number(ciLo) - row.ciLo), row.config).toBeLessThanOrEqual(0.00051);
      expect(Math.abs(Number(ciHi) - row.ciHi), row.config).toBeLessThanOrEqual(0.00051);
    }
    expect(claim(perfRow("op_prefill_t1"))).toBe("1.235× [1.227, 1.243]");
    expect(claim(perfRow("model_prefill_p2048_t4"))).toBe("1.050× [1.027, 1.066]");
  });

  it("counts whole pairs", () => {
    for (const row of perf.rows) {
      expect(row.win * row.n).toBeCloseTo(pairsWon(row), 6);
    }
    expect(pairsWon(perfRow("paged_bs16_p1024_t4"))).toBe(40);
  });
});
