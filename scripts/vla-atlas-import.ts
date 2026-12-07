// Writes the vla-atlas camera confirmation run into src/projects/vla-atlas/data/results.json from
// the analysis.json that the vla-atlas repository's scripts/analyse.py wrote for it, so the page's
// numbers are copied by code, not typed by hand (src/projects/vla-atlas/data/SOURCE.md). It adds or
// replaces the factor "camera2" at the top of the list and marks the plan item
// "camera-confirmation" done; every other entry is written back unchanged. Rates are rounded to 4
// decimals, Wilson intervals and p-values to 6 (so the page's whole percentages match analyse.py's:
// 0.374974 is 37%, where 0.375 would round to 38%) and differences to 0.1 point.
//
// The analysis, fixed in advance in the repository's PLAN.md ("Camera confirmation run"): the
// primary test is the trend over |angle| in both directions; the effect counts as confirmed only
// if that trend is significant (p < 0.05) and falling. Each direction's own trend and each angle
// against its mirror are secondary.
//
// Usage: node scripts/vla-atlas-import.ts <analysis.json>
//        npx prettier --write src/projects/vla-atlas/data/results.json

import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const RUN = "camera2-7x20x2-fresh";
/** The run's commit (run.json: clean, the same in both sessions) and analyse.py's commit. */
const COMMIT = "0cb46c6";
const CONFIRMS = "camera1";
const FINISHED = "Dec 7";
const ALPHA = 0.05;
const OUT = resolve(import.meta.dirname, "..", "src/projects/vla-atlas/data/results.json");

interface Comparison {
  a: string;
  b: string;
  pairs: number;
  rate_a: number;
  rate_b: number;
  diff: number;
  diff_ci95_cluster_bootstrap: [number, number];
  p_perm_states: number;
  p_holm: number;
}
interface TrendOut {
  levels: number[];
  scores: number[];
  initial_states: number;
  blocks: number;
  statistic: number;
  states_falling: number;
  states_rising: number;
  p_perm_states: number;
  note: string;
}
interface Analysis {
  run_id: string;
  factor: string;
  episodes: number;
  levels: {
    level: number;
    label: string;
    n: number;
    successes: number;
    rate: number;
    ci95: number[];
  }[];
  trend: TrendOut;
  trend_by_direction: { positive: TrendOut; negative: TrendOut };
  vs_stock: Comparison[];
  mirror: Comparison[];
}

function check(ok: boolean, what: string): asserts ok {
  if (!ok) throw new Error(`vla-atlas-import: ${what}`);
}
const round = (v: number, digits: number) => Number(v.toFixed(digits));
const r4 = (v: number) => round(v, 4);
const r6 = (v: number) => round(v, 6);
const p6 = r6;
const pts = (v: number) => round(v * 100, 1);
/** The page's p format (src/projects/vla-atlas/data.ts, pText), for the generated sentences. */
const pText = (v: number) =>
  v >= 0.9995 ? "1" : v < 0.0001 ? "< 0.0001" : v < 0.001 ? v.toFixed(4) : v.toFixed(3);
/** The page's label for an angle: a true minus sign, and a plus on the positive side. */
const label = (deg: number) => (deg < 0 ? `−${-deg}°` : deg > 0 ? `+${deg}°` : "0°");

const path = process.argv[2];
check(path !== undefined, "usage: node scripts/vla-atlas-import.ts <analysis.json>");
const text = readFileSync(path, "utf8");
const a = JSON.parse(text) as Analysis;
check(a.run_id === RUN && a.factor === "camera", `expected ${RUN}, got ${a.run_id}`);

const byLabel = new Map(a.levels.map((l) => [l.label, l]));
const raw = (deg: number) => `${deg}°`; // analyse.py's own labels: "-30°", "0°", "10°"
check(byLabel.has("0°"), "no stock level 0°");
const layouts = a.trend.initial_states;
const seeds = a.trend.blocks / layouts;
check(Number.isInteger(seeds), "blocks must be a whole number of seeds per layout");
check(
  a.levels.reduce((s, l) => s + l.n, 0) === a.episodes,
  "level counts must add up to the episodes",
);

const levels = a.levels.map((l) => {
  check(l.label === raw(l.level), `unexpected label ${l.label}`);
  check(Math.abs(l.rate - l.successes / l.n) < 1e-9, `${l.label}: rate is not successes / n`);
  check(l.ci95.length === 2, `${l.label}: the Wilson interval needs two ends`);
  const out: Record<string, unknown> = {
    label: label(l.level),
    succeeded: l.successes,
    n: l.n,
    rate: r4(l.successes / l.n),
    ci: l.ci95.map(r6),
  };
  if (l.level === 0) return out;
  const c = a.vs_stock.find((x) => x.a === "0°" && x.b === l.label);
  check(c !== undefined && c.pairs === l.n, `${l.label}: no paired comparison with 0°`);
  check(Math.abs(c.rate_b - c.rate_a - c.diff) < 1e-9, `${l.label}: diff is not b - a`);
  return {
    ...out,
    deltaPts: pts(c.diff),
    deltaCi: c.diff_ci95_cluster_bootstrap.map(pts),
    p: p6(c.p_perm_states),
    pHolm: p6(c.p_holm),
  };
});

function trend(t: TrendOut) {
  const flat = t.initial_states - t.states_falling - t.states_rising;
  check(flat >= 0, "more layouts falling and rising than there are");
  return {
    p: p6(t.p_perm_states),
    layoutsFalling: t.states_falling,
    layoutsRising: t.states_rising,
    layoutsFlat: flat,
  };
}

// The primary test: scores are the rank of |angle|, both directions together.
const primary = a.trend;
check(primary.note.startsWith("primary"), "analysis.json's trend is not the primary test");
check(
  primary.levels.every((lv, i) => primary.scores[i] === [0, 10, 20, 30].indexOf(Math.abs(lv))),
  "the primary trend must score |angle|",
);
// A negative statistic is a fall: the direction trends' falling and rising counts agree with it.
const confirmed = primary.p_perm_states < ALPHA && primary.statistic < 0;

const directions = (["positive", "negative"] as const).map((direction) => {
  const t = a.trend_by_direction[direction];
  check(t.note.startsWith("secondary"), `the ${direction} trend is not marked secondary`);
  return {
    direction,
    label:
      direction === "positive"
        ? "positive: counter-clockwise seen from above, the first run's direction"
        : "negative: clockwise seen from above",
    ...trend(t),
  };
});

const mirror = a.mirror.map((m) => {
  const deg = Number.parseFloat(m.b);
  check(m.a === raw(-deg) && m.b === raw(deg) && deg > 0, `unexpected mirror pair ${m.a}/${m.b}`);
  check(Math.abs(m.rate_b - m.rate_a - m.diff) < 1e-9, `${m.a}/${m.b}: diff is not b - a`);
  return {
    a: label(-deg),
    b: label(deg),
    deltaPts: pts(m.diff),
    deltaCi: m.diff_ci95_cluster_bootstrap.map(pts),
    p: p6(m.p_perm_states),
    pHolm: p6(m.p_holm),
  };
});

const minHolm = Math.min(...a.vs_stock.map((c) => p6(c.p_holm)));
const pPrimary = pText(p6(primary.p_perm_states));
const camera2 = {
  id: "camera2",
  name: "Camera pose (orbit), confirmation run, both directions",
  run: RUN,
  runCommit: COMMIT,
  episodes: a.episodes,
  layouts,
  seeds,
  levels,
  trend: { ...trend(primary), preregistered: true },
  directionTrends: directions,
  mirror,
  confirmation: { of: CONFIRMS, confirmed },
  uncommitted: `run ${RUN}, analysis by scripts/analyse.py at ${COMMIT}, results not yet committed to the repository`,
  verdict:
    `${confirmed ? "Confirmed" : "Not confirmed"}. The test fixed in advance, a trend over the ` +
    `size of the rotation in both directions, gave p = ${pPrimary} ` +
    `(${primary.states_falling} layouts fall, ${primary.states_rising} rise); the plan ` +
    `required p < ${ALPHA} and a fall. No angle differs from stock after Holm correction ` +
    `(smallest: ${pText(minHolm)}).`,
};

// Rewrite results.json: the new factor first, everything else as it was.
const results = JSON.parse(readFileSync(OUT, "utf8")) as {
  factors: { id: string }[];
  pending: { id: string; status: string; description: string }[];
};
check(
  results.factors.some((f) => f.id === CONFIRMS),
  `results.json has no factor ${CONFIRMS}`,
);
results.factors = [camera2, ...results.factors.filter((f) => f.id !== camera2.id)];
const item = results.pending.find((p) => p.id === "camera-confirmation");
check(item !== undefined, "results.json has no camera-confirmation item");
item.status = "done";
item.description =
  `Done ${FINISHED}: fresh seeds, the camera turned both ways, analysis fixed in advance in ` +
  `PLAN.md. The pre-registered test ${confirmed ? "confirmed" : "did not confirm"} a camera ` +
  "effect; the numbers are below. The results are not yet committed to the repository.";

// Python's json.dumps writes these fields as floats ("1.0", "-15.0"); keep that, so the entries
// this script does not touch are written back byte for byte (after prettier).
const FLOATS = new Set(["rate", "ci", "deltaPts", "deltaCi", "p", "pHolm"]);
function dump(v: unknown, indent: string, float: boolean): string {
  if (typeof v === "number") return float && Number.isInteger(v) ? v.toFixed(1) : JSON.stringify(v);
  const inner = `${indent}  `;
  if (Array.isArray(v))
    return v.length === 0
      ? "[]"
      : `[\n${v.map((x) => inner + dump(x, inner, float)).join(",\n")}\n${indent}]`;
  if (typeof v === "object" && v !== null) {
    const rows = Object.entries(v).map(
      ([k, x]) => `${inner}${JSON.stringify(k)}: ${dump(x, inner, FLOATS.has(k))}`,
    );
    return `{\n${rows.join(",\n")}\n${indent}}`;
  }
  return JSON.stringify(v);
}
writeFileSync(OUT, `${dump(results, "", false)}\n`);

const sha1 = (s: string) => createHash("sha1").update(s).digest("hex");
console.log(`wrote ${RUN} into ${OUT}`);
console.log(`analysis.json sha1 ${sha1(text)}`);
console.log(
  `primary p ${pPrimary}; ${confirmed ? "confirmed" : "not confirmed"}; then run prettier on it`,
);
