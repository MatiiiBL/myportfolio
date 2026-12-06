import raw from "./data/results.json";

// The vla-atlas results, typed and checked. Every number on the page comes from data/results.json
// (see data/SOURCE.md), so final results drop in by editing that file. parseResults throws on a
// malformed file, so a bad edit fails the unit tests and the build instead of shipping.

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
  earlierRun?: { run: string; episodes: number; layouts: number; seeds: number; note: string };
  verdict: string;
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

function factor(v: unknown, path: string): Factor {
  const o = obj(v, path);
  const trend = opt(
    o,
    "trend",
    (x, p) => {
      const t = obj(x, p);
      return {
        p: prob(t.p, `${p}.p`),
        layoutsFalling: opt(t, "layoutsFalling", count, p),
        layoutsRising: opt(t, "layoutsRising", count, p),
        layoutsFlat: opt(t, "layoutsFlat", count, p),
        posthoc: t.posthoc === undefined ? undefined : t.posthoc === true,
      };
    },
    path,
  );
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
    (x, p) => {
      const r = obj(x, p);
      return {
        run: str(r.run, `${p}.run`),
        episodes: count(r.episodes, `${p}.episodes`),
        layouts: count(r.layouts, `${p}.layouts`),
        seeds: count(r.seeds, `${p}.seeds`),
        note: str(r.note, `${p}.note`),
      };
    },
    path,
  );
  return {
    id: str(o.id, `${path}.id`),
    name: str(o.name, `${path}.name`),
    run: str(o.run, `${path}.run`),
    runCommit: str(o.runCommit, `${path}.runCommit`),
    episodes: count(o.episodes, `${path}.episodes`),
    layouts: count(o.layouts, `${path}.layouts`),
    seeds: count(o.seeds, `${path}.seeds`),
    levels: levels(o.levels, `${path}.levels`),
    trend,
    replication,
    pooledSaidVsUnsaid,
    earlierRun,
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

export const pct = (v: number) => `${Math.round(v * 100)}%`;
export const ciText = ([lo, hi]: [number, number]) =>
  `${Math.round(lo * 100)}–${Math.round(hi * 100)}%`;
const signed = (v: number) => (v > 0 ? `+${v}` : v < 0 ? `−${Math.abs(v)}` : "0");
export const ptsText = (v: number) => `${signed(v)} pts`;
export const deltaCiText = ([lo, hi]: [number, number]) => `${signed(lo)} to ${signed(hi)}`;
export const pText = (v: number) => (v >= 0.995 ? "1" : v < 0.1 ? v.toFixed(3) : v.toFixed(2));
