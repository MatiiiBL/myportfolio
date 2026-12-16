import raw from "./data/results.json";
import { holm } from "./stats";

// The vla-atlas results, typed and checked. Every number on the page comes from data/results.json
// (see data/SOURCE.md), so final results drop in by editing that file; the camera confirmation
// run is written into it from its analysis.json by scripts/vla-atlas-import.ts. parseResults
// throws on a malformed file, so a bad edit fails the unit tests and the build instead of shipping.

export interface Level {
  label: string;
  succeeded: number;
  n: number;
  /** Success rate, 0..1. */
  rate: number;
  /** Wilson 95% interval, 0..1. */
  ci: [number, number];
  /** Paired difference against the stock level, in points; absent on the stock level. */
  deltaPts?: number;
  deltaCi?: [number, number];
  p?: number;
  pHolm?: number;
}

export interface Trend {
  p: number;
  layoutsFalling?: number;
  layoutsRising?: number;
  layoutsFlat?: number;
  /** True when the test was chosen after seeing the data. */
  posthoc?: boolean;
  /** True when the test is the primary one, fixed in advance in PLAN.md before the run. */
  preregistered?: boolean;
}

/** A secondary trend over one direction of an ordered factor (the camera turned one way). */
export interface DirectionTrend extends Trend {
  direction: "positive" | "negative";
  label: string;
  /**
   * Holm-adjusted over the run's direction trends, as the plan corrects them (PLAN.md:224-225).
   * Computed here: analyse.py at the source commit writes no Holm value for them (see SOURCE.md).
   */
  pHolm: number;
}

/** A secondary comparison of a level with its mirror image: `b` (+θ) against `a` (−θ). */
export interface MirrorPair {
  a: string;
  b: string;
  deltaPts: number;
  deltaCi: [number, number];
  p: number;
  pHolm: number;
}

export interface Factor {
  id: string;
  name: string;
  run: string;
  runCommit: string;
  episodes: number;
  layouts: number;
  seeds: number;
  levels: Level[];
  trend?: Trend;
  replication?: { run: string; runCommit: string; episodes: number; levels: Level[] };
  pooledSaidVsUnsaid?: { deltaPts: number; deltaCi: [number, number]; p: number };
  earlierRun?: EarlierRun;
  /** Secondary trends of each direction alone, each with its Holm-adjusted p. */
  directionTrends?: DirectionTrend[];
  mirror?: MirrorPair[];
  /** Set on a confirmation run: the factor it checks and whether the rule fixed in advance held. */
  confirmation?: { of: string; confirmed: boolean };
  /**
   * Set while the run's results are not committed to the repository: the citation to show in
   * place of a link to results/<run>/analysis.json, which does not exist at the source commit.
   */
  uncommitted?: string;
  verdict: string;
}

/**
 * A smaller run of the same factor before the one in `levels`. Its levels and trend, when given,
 * are copied from its analysis.json like the main run's (the findings page charts them).
 */
export interface EarlierRun {
  run: string;
  runCommit?: string;
  episodes: number;
  layouts: number;
  seeds: number;
  note: string;
  levels?: Level[];
  trend?: Trend;
}

export interface PendingItem {
  id: string;
  title: string;
  status: "pending" | "scheduled" | "done";
  description: string;
}

export interface Results {
  source: { repo: string; repoPublic: boolean; commit: string; files: string[]; notes: string };
  task: string;
  factors: Factor[];
  pending: PendingItem[];
}

type Obj = Record<string, unknown>;

function fail(path: string, what: string): never {
  throw new Error(`vla-atlas results.json: ${path} ${what}`);
}
function obj(v: unknown, path: string): Obj {
  if (typeof v !== "object" || v === null || Array.isArray(v)) fail(path, "must be an object");
  return v as Obj;
}
function str(v: unknown, path: string): string {
  if (typeof v !== "string" || v.length === 0) fail(path, "must be a non-empty string");
  return v;
}
function num(v: unknown, path: string): number {
  if (typeof v !== "number" || !Number.isFinite(v)) fail(path, "must be a finite number");
  return v;
}
function count(v: unknown, path: string): number {
  const n = num(v, path);
  if (!Number.isInteger(n) || n < 0) fail(path, "must be a whole number");
  return n;
}
function prob(v: unknown, path: string): number {
  const n = num(v, path);
  if (n < 0 || n > 1) fail(path, "must be between 0 and 1");
  return n;
}
function arr(v: unknown, path: string): unknown[] {
  if (!Array.isArray(v)) fail(path, "must be an array");
  return v;
}
function interval(v: unknown, path: string, check: (x: unknown, p: string) => number) {
  const a = arr(v, path);
  if (a.length !== 2) fail(path, "must have two ends");
  const lo = check(a[0], `${path}[0]`);
  const hi = check(a[1], `${path}[1]`);
  if (lo > hi) fail(path, "must be [low, high]");
  return [lo, hi] as [number, number];
}
function opt<T>(o: Obj, key: string, read: (v: unknown, p: string) => T, path: string) {
  return o[key] === undefined ? undefined : read(o[key], `${path}.${key}`);
}

function level(v: unknown, path: string): Level {
  const o = obj(v, path);
  const succeeded = count(o.succeeded, `${path}.succeeded`);
  const n = count(o.n, `${path}.n`);
  if (n === 0 || succeeded > n) fail(path, "must have 0 < n and succeeded <= n");
  const rate = prob(o.rate, `${path}.rate`);
  if (Math.abs(rate - succeeded / n) > 0.001) fail(`${path}.rate`, "must equal succeeded / n");
  const ci = interval(o.ci, `${path}.ci`, prob);
  if (ci[0] > rate || ci[1] < rate) fail(`${path}.ci`, "must contain the rate");
  const deltaPts = opt(o, "deltaPts", num, path);
  const deltaCi = opt(o, "deltaCi", (x, p) => interval(x, p, num), path);
  if ((deltaPts === undefined) !== (deltaCi === undefined))
    fail(path, "must give deltaPts and deltaCi together");
  return {
    label: str(o.label, `${path}.label`),
    succeeded,
    n,
    rate,
    ci,
    deltaPts,
    deltaCi,
    p: opt(o, "p", prob, path),
    pHolm: opt(o, "pHolm", prob, path),
  };
}

function levels(v: unknown, path: string): Level[] {
  const list = arr(v, path).map((x, i) => level(x, `${path}[${i}]`));
  if (list.length < 2) fail(path, "must have at least two levels");
  if (list.filter((l) => l.deltaPts === undefined).length !== 1)
    fail(path, "must have exactly one stock level (the one without deltaPts)");
  return list;
}

function trendOf(x: unknown, p: string, layouts: number): Trend {
  const t = obj(x, p);
  const trend: Trend = {
    p: prob(t.p, `${p}.p`),
    layoutsFalling: opt(t, "layoutsFalling", count, p),
    layoutsRising: opt(t, "layoutsRising", count, p),
    layoutsFlat: opt(t, "layoutsFlat", count, p),
    posthoc: t.posthoc === undefined ? undefined : t.posthoc === true,
    preregistered: t.preregistered === undefined ? undefined : t.preregistered === true,
  };
  if (trend.posthoc && trend.preregistered) fail(p, "cannot be both posthoc and preregistered");
  const { layoutsFalling: f, layoutsRising: r, layoutsFlat: z } = trend;
  if (f !== undefined && r !== undefined && z !== undefined && f + r + z !== layouts)
    fail(p, "must count every layout once (falling + rising + flat = layouts)");
  return trend;
}

function factor(v: unknown, path: string): Factor {
  const o = obj(v, path);
  const layouts = count(o.layouts, `${path}.layouts`);
  const trend = opt(o, "trend", (x, p) => trendOf(x, p, layouts), path);
  const replication = opt(
    o,
    "replication",
    (x, p) => {
      const r = obj(x, p);
      return {
        run: str(r.run, `${p}.run`),
        runCommit: str(r.runCommit, `${p}.runCommit`),
        episodes: count(r.episodes, `${p}.episodes`),
        levels: levels(r.levels, `${p}.levels`),
      };
    },
    path,
  );
  const pooledSaidVsUnsaid = opt(
    o,
    "pooledSaidVsUnsaid",
    (x, p) => {
      const r = obj(x, p);
      return {
        deltaPts: num(r.deltaPts, `${p}.deltaPts`),
        deltaCi: interval(r.deltaCi, `${p}.deltaCi`, num),
        p: prob(r.p, `${p}.p`),
      };
    },
    path,
  );
  const earlierRun = opt(
    o,
    "earlierRun",
    (x, p): EarlierRun => {
      const r = obj(x, p);
      const runLayouts = count(r.layouts, `${p}.layouts`);
      const runLevels = opt(r, "levels", levels, p);
      if (runLevels) {
        const episodes = runLevels.reduce((sum, l) => sum + l.n, 0);
        if (episodes !== r.episodes) fail(`${p}.levels`, "must hold the run's episodes");
      }
      return {
        run: str(r.run, `${p}.run`),
        runCommit: opt(r, "runCommit", str, p),
        episodes: count(r.episodes, `${p}.episodes`),
        layouts: runLayouts,
        seeds: count(r.seeds, `${p}.seeds`),
        note: str(r.note, `${p}.note`),
        levels: runLevels,
        trend: opt(r, "trend", (t, q) => trendOf(t, q, runLayouts), p),
      };
    },
    path,
  );
  const levelList = levels(o.levels, `${path}.levels`);
  const labels = new Set(levelList.map((l) => l.label));
  const directionTrends = opt(
    o,
    "directionTrends",
    (x, p) => {
      const trends = arr(x, p).map((d, i): Omit<DirectionTrend, "pHolm"> => {
        const q = `${p}[${i}]`;
        const t = obj(d, q);
        if (t.direction !== "positive" && t.direction !== "negative")
          fail(`${q}.direction`, 'must be "positive" or "negative"');
        return {
          ...trendOf(d, q, layouts),
          direction: t.direction,
          label: str(t.label, `${q}.label`),
        };
      });
      const adjusted = holm(trends.map((t) => t.p));
      return trends.map((t, i): DirectionTrend => ({ ...t, pHolm: adjusted[i] ?? 1 }));
    },
    path,
  );
  const mirror = opt(
    o,
    "mirror",
    (x, p) =>
      arr(x, p).map((m, i): MirrorPair => {
        const q = `${p}[${i}]`;
        const r = obj(m, q);
        const a = str(r.a, `${q}.a`);
        const b = str(r.b, `${q}.b`);
        if (!labels.has(a) || !labels.has(b)) fail(q, "must compare two levels of the table");
        return {
          a,
          b,
          deltaPts: num(r.deltaPts, `${q}.deltaPts`),
          deltaCi: interval(r.deltaCi, `${q}.deltaCi`, num),
          p: prob(r.p, `${q}.p`),
          pHolm: prob(r.pHolm, `${q}.pHolm`),
        };
      }),
    path,
  );
  const confirmation = opt(
    o,
    "confirmation",
    (x, p) => {
      const c = obj(x, p);
      if (typeof c.confirmed !== "boolean") fail(`${p}.confirmed`, "must be true or false");
      return { of: str(c.of, `${p}.of`), confirmed: c.confirmed };
    },
    path,
  );
  return {
    id: str(o.id, `${path}.id`),
    name: str(o.name, `${path}.name`),
    run: str(o.run, `${path}.run`),
    runCommit: str(o.runCommit, `${path}.runCommit`),
    episodes: count(o.episodes, `${path}.episodes`),
    layouts,
    seeds: count(o.seeds, `${path}.seeds`),
    levels: levelList,
    trend,
    replication,
    pooledSaidVsUnsaid,
    earlierRun,
    directionTrends,
    mirror,
    confirmation,
    uncommitted: opt(o, "uncommitted", str, path),
    verdict: str(o.verdict, `${path}.verdict`),
  };
}

function pendingItem(v: unknown, path: string): PendingItem {
  const o = obj(v, path);
  const status = o.status;
  if (status !== "pending" && status !== "scheduled" && status !== "done")
    fail(`${path}.status`, 'must be "pending", "scheduled" or "done"');
  // A pending item carries words only: its numbers go into `factors` once they exist.
  for (const [key, value] of Object.entries(o))
    if (typeof value === "number") fail(`${path}.${key}`, "must not be a number on a pending item");
  return {
    id: str(o.id, `${path}.id`),
    title: str(o.title, `${path}.title`),
    status,
    description: str(o.description, `${path}.description`),
  };
}

/** Validates the parsed results file and returns it typed; throws on the first problem. */
export function parseResults(input: unknown): Results {
  const o = obj(input, "(root)");
  const s = obj(o.source, "source");
  const commit = str(s.commit, "source.commit");
  if (!/^[0-9a-f]{40}$/.test(commit)) fail("source.commit", "must be a full 40-character SHA");
  const factors = arr(o.factors, "factors").map((x, i) => factor(x, `factors[${i}]`));
  if (new Set(factors.map((f) => f.id)).size !== factors.length)
    fail("factors", "ids must be unique");
  factors.forEach((f, i) => {
    if (f.confirmation && !factors.some((g) => g.id === f.confirmation?.of && g !== f))
      fail(`factors[${i}].confirmation.of`, "must name another factor");
  });
  const pending = arr(o.pending, "pending").map((x, i) => pendingItem(x, `pending[${i}]`));
  return {
    source: {
      repo: str(s.repo, "source.repo"),
      repoPublic: s.repoPublic === true,
      commit,
      files: arr(s.files, "source.files").map((x, i) => str(x, `source.files[${i}]`)),
      notes: str(s.notes, "source.notes"),
    },
    task: str(o.task, "task"),
    factors,
    pending,
  };
}

export const RESULTS: Results = parseResults(raw);

/** The level every other level is compared against. */
export function stockLevel(levels: Level[]): Level {
  const stock = levels.find((l) => l.deltaPts === undefined);
  if (!stock) throw new Error("no stock level");
  return stock;
}

/**
 * A rate as a whole percentage, rounded the way the repository's Python tables round it: an exact
 * half goes to the even neighbour (21 of 40 is 52%, 15 of 40 is 38%), anything else to the nearest.
 */
export const pct = (v: number) => {
  const x = v * 100;
  const lo = Math.floor(x);
  return `${x - lo === 0.5 ? (lo % 2 === 0 ? lo : lo + 1) : Math.round(x)}%`;
};
export const ciText = ([lo, hi]: [number, number]) =>
  `${Math.round(lo * 100)}–${Math.round(hi * 100)}%`;
const signed = (v: number) => (v > 0 ? `+${v}` : v < 0 ? `−${Math.abs(v)}` : "0");
export const ptsText = (v: number) => `${signed(v)} pts`;
export const deltaCiText = ([lo, hi]: [number, number]) => `${signed(lo)} to ${signed(hi)}`;
/** A p-value to three decimals, or four below 0.001 (0.0007), and "1" at the top. */
export const pText = (v: number) =>
  v >= 0.9995 ? "1" : v < 0.0001 ? "< 0.0001" : v < 0.001 ? v.toFixed(4) : v.toFixed(3);
