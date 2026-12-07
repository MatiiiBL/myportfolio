import perf from "./data/perf-2026-12-06.json";

// The paired run of 2026-12-06 (data/SOURCE.md): how each row may be quoted, and the text the
// page and the chart print for it. Numbers are drawn from the CSV values and printed from the
// report's own three-decimal strings.

export type PerfRow = (typeof perf.rows)[number];

/**
 * How a row may be quoted. "ratio": its CI excludes 1.0, so the median and CI are a claim.
 * "range": the CI excludes 1.0 but is wide, with an order effect, so only the range is quoted.
 * "none": the CI includes 1.0, so the row reads "no measurable difference" and no number.
 */
export type Show = "ratio" | "range" | "none";

export interface PerfItem {
  row: PerfRow;
  /** Short enough for one line of a phone-width chart. */
  label: string;
  show: Show;
}

export interface PerfGroup {
  title: string;
  /** What the ratio divides: "new / base", or the bf16 cache over the f32 one in the new build. */
  ratio: string;
  items: PerfItem[];
}

export const PERF_SOURCE = perf.source;

const ROWS = new Map(perf.rows.map((r) => [r.config, r]));

export function perfRow(config: string): PerfRow {
  const row = ROWS.get(config);
  if (!row) throw new Error(`No paired-run row ${config}`);
  return row;
}

export const PERF_GROUPS: PerfGroup[] = [
  {
    title: "Attention op",
    ratio: "new / base",
    items: [
      { row: perfRow("op_prefill_t1"), label: "prefill · 2048 tokens · 1 thread", show: "ratio" },
      {
        row: perfRow("op_prefill_t10"),
        label: "prefill · 2048 tokens · 10 threads",
        show: "ratio",
      },
      { row: perfRow("op_decode_c1024_t1"), label: "decode · ctx 1024 · 1 thread", show: "ratio" },
      {
        row: perfRow("op_decode_c1024_t10"),
        label: "decode · ctx 1024 · 10 threads",
        show: "ratio",
      },
      { row: perfRow("op_decode_c4096_t1"), label: "decode · ctx 4096 · 1 thread", show: "ratio" },
      {
        row: perfRow("op_decode_c4096_t10"),
        label: "decode · ctx 4096 · 10 threads",
        show: "range",
      },
    ],
  },
  {
    title: "Whole model, 2048-token prompt",
    ratio: "new / base",
    items: [
      { row: perfRow("model_prefill_p2048_t1"), label: "prefill · 1 thread", show: "ratio" },
      { row: perfRow("model_prefill_p2048_t4"), label: "prefill · 4 threads", show: "ratio" },
      { row: perfRow("model_decode_p2048_t1"), label: "decode · 1 thread", show: "ratio" },
      { row: perfRow("model_decode_p2048_t4"), label: "decode · 4 threads", show: "ratio" },
      {
        row: perfRow("model_decode_p128_t4_control"),
        label: "control: decode, 128-token prompt",
        show: "none",
      },
    ],
  },
  {
    title: "Paged KV cache",
    ratio: "new / base",
    items: [
      {
        row: perfRow("paged_bs16_p1024_t4"),
        label: "decode · block 16 · 1024 tokens",
        show: "ratio",
      },
    ],
  },
  {
    title: "bf16 KV / f32 KV, new build only",
    ratio: "bf16 KV cache / f32 KV cache",
    items: [
      {
        row: perfRow("cli_kvbf16_vs_f32_wq8_0_t4_ctx2048"),
        label: "CLI decode · q8_0 weights",
        show: "ratio",
      },
      {
        row: perfRow("cli_kvbf16_vs_f32_wbf16_t4_ctx2048"),
        label: "CLI decode · bf16 weights",
        show: "ratio",
      },
    ],
  },
];

/** True when the bootstrap 95% CI of the median ratio leaves out 1.0 (no change). */
export function excludesOne(row: PerfRow): boolean {
  return row.ciLo > 1 || row.ciHi < 1;
}

/** "1.235× [1.227, 1.243]", from the report's table. */
export function claim(row: PerfRow): string {
  return `${row.table.median}× [${row.table.ciLo}, ${row.table.ciHi}]`;
}

/** "1.225× to 1.359×": the CI alone, for the row the report quotes as a range. */
export function range(row: PerfRow): string {
  return `${row.table.ciLo}× to ${row.table.ciHi}×`;
}

/** Pairs in which the second variant (new, or the bf16 cache) was faster. */
export function pairsWon(row: PerfRow): number {
  return Math.round(row.win * row.n);
}
