import raw from "./data/quantisation.json";

// The slots for the quantisation follow-up's results (data/quantisation.json, see
// ../data/SOURCE.md). The study is blinded until its single analysis runs after the last night
// (PREREG.md section 10), so while `status` is "blinded" every result must be null and the page
// reads "pending". parseQuantisation throws on a result that is not null while blinded, and on
// any key it does not know, anywhere in the file, since the whole file ships in the page's
// JavaScript; either fails the unit tests and the build. (It does not read the free-text
// strings for numbers.) Once the analysis has run, its numbers drop in by editing the file and
// setting `status` to "final": then every test and rate needs a result or a `missing` reason.

export type ArmId = "ref" | "int8" | "int4";
export type Shift = "camera" | "lighting";
export type Family = "primary" | "secondary";

/**
 * The verdicts of PREREG.md section 5's decision rule. analyze_quant.py writes each as a sentence
 * in `decision.verdict`; this is a hand mapping of those sentences, with its "opposite" verdict
 * as "lost less". Its "no data" is a `missing` reason here, and the note it appends when the arms
 * differ at the stock view is `scaleNote`.
 */
export type Decision = "supported" | "no claim" | "lost less" | "floor" | "not significant";
const DECISIONS: Decision[] = ["supported", "no claim", "lost less", "floor", "not significant"];

export interface TestResult {
  /** Δ̂ = drop(compared) − drop(control), in points; negative when the compared arm loses more. */
  deltaPts: number;
  /** 95% percentile cluster bootstrap over layouts, in points. */
  deltaCi: [number, number];
  /** Two-sided sign-flip permutation over layouts. */
  p: number;
  /** Holm-adjusted within the test's family. */
  pHolm: number;
  /** Whether the logit-scale estimate has Δ̂'s sign; null when it could not be estimated. */
  logitAgrees: boolean | null;
  decision: Decision;
  /** The plan's note that the size in points depends on the scale (PREREG.md:269-271). */
  scaleNote: boolean;
  /** Set when an arm of the test was stopped by the floor stop (PREREG.md:295-296, 564-582). */
  floorStop: boolean;
  /** The layouts and complete blocks the test used. */
  layouts: number;
  blocks: number;
}

export interface Test {
  id: string;
  family: Family;
  control: ArmId;
  compared: ArmId;
  shift: Shift;
  result: TestResult | null;
  /** In a final file, why a test has no result (an optional test with no data). */
  missing?: string;
}

export interface Rate {
  succeeded: number;
  n: number;
  rate: number;
  /** Wilson 95% interval, 0..1. */
  ci: [number, number];
}

export interface Quantisation {
  status: "blinded" | "final";
  /** When the results are due, as words: "Dec 2026". */
  expected: string;
  source: { repo: string; commit: string; design: string; results: string };
  arms: { id: ArmId; quant: string; label: string }[];
  levels: { id: string; label: string }[];
  tests: Test[];
  rates: { arm: ArmId; level: string; result: Rate | null; missing?: string }[];
}

type Obj = Record<string, unknown>;

function fail(path: string, what: string): never {
  throw new Error(`vla-atlas quantisation.json: ${path} ${what}`);
}
function obj(v: unknown, path: string): Obj {
  if (typeof v !== "object" || v === null || Array.isArray(v)) fail(path, "must be an object");
  return v as Obj;
}
function str(v: unknown, path: string): string {
  if (typeof v !== "string" || v.length === 0) fail(path, "must be a non-empty string");
  return v;
}
function arr(v: unknown, path: string): unknown[] {
  if (!Array.isArray(v)) fail(path, "must be an array");
  return v;
}
function num(v: unknown, path: string): number {
  if (typeof v !== "number" || !Number.isFinite(v)) fail(path, "must be a finite number");
  return v;
}
function prob(v: unknown, path: string): number {
  const n = num(v, path);
  if (n < 0 || n > 1) fail(path, "must be between 0 and 1");
  return n;
}
function count(v: unknown, path: string): number {
  const n = num(v, path);
  if (!Number.isInteger(n) || n < 0) fail(path, "must be a whole number");
  return n;
}
function pair(v: unknown, path: string, read: (x: unknown, p: string) => number) {
  const a = arr(v, path);
  if (a.length !== 2) fail(path, "must have two ends");
  const lo = read(a[0], `${path}[0]`);
  const hi = read(a[1], `${path}[1]`);
  if (lo > hi) fail(path, "must be [low, high]");
  return [lo, hi] as [number, number];
}
/** Throws on a key outside `allowed`: nothing unchecked can ride along into the bundle. */
function only(o: Obj, allowed: readonly string[], path: string) {
  const extra = Object.keys(o).filter((k) => !allowed.includes(k));
  if (extra.length > 0) fail(path, `has unknown key ${extra.map((k) => `"${k}"`).join(", ")}`);
}
function bool(v: unknown, path: string): boolean {
  if (typeof v !== "boolean") fail(path, "must be true or false");
  return v;
}
function unique(ids: string[], path: string) {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) fail(path, `has "${id}" twice`);
    seen.add(id);
  }
}
function oneOf<T extends string>(v: unknown, allowed: readonly T[], path: string): T {
  if (typeof v !== "string" || !allowed.includes(v as T))
    fail(path, `must be one of ${allowed.join(", ")}`);
  return v as T;
}

const ARMS: ArmId[] = ["ref", "int8", "int4"];

function testResult(v: unknown, path: string): TestResult {
  const o = obj(v, path);
  only(
    o,
    [
      "deltaPts",
      "deltaCi",
      "p",
      "pHolm",
      "logitAgrees",
      "decision",
      "scaleNote",
      "floorStop",
      "layouts",
      "blocks",
    ],
    path,
  );
  const logit = o.logitAgrees;
  if (logit !== null && typeof logit !== "boolean")
    fail(`${path}.logitAgrees`, "must be true, false or null");
  const deltaPts = num(o.deltaPts, `${path}.deltaPts`);
  const deltaCi = pair(o.deltaCi, `${path}.deltaCi`, num);
  if (deltaCi[0] > deltaPts || deltaCi[1] < deltaPts)
    fail(`${path}.deltaCi`, "must contain deltaPts");
  return {
    deltaPts,
    deltaCi,
    p: prob(o.p, `${path}.p`),
    pHolm: prob(o.pHolm, `${path}.pHolm`),
    logitAgrees: logit,
    decision: oneOf(o.decision, DECISIONS, `${path}.decision`),
    scaleNote: bool(o.scaleNote, `${path}.scaleNote`),
    floorStop: bool(o.floorStop, `${path}.floorStop`),
    layouts: count(o.layouts, `${path}.layouts`),
    blocks: count(o.blocks, `${path}.blocks`),
  };
}

function rate(v: unknown, path: string): Rate {
  const o = obj(v, path);
  only(o, ["succeeded", "n", "rate", "ci"], path);
  const succeeded = count(o.succeeded, `${path}.succeeded`);
  const n = count(o.n, `${path}.n`);
  if (n === 0 || succeeded > n) fail(path, "must have 0 < n and succeeded <= n");
  const r = prob(o.rate, `${path}.rate`);
  if (Math.abs(r - succeeded / n) > 0.001) fail(`${path}.rate`, "must equal succeeded / n");
  const ci = pair(o.ci, `${path}.ci`, prob);
  if (ci[0] > r || ci[1] < r) fail(`${path}.ci`, "must contain the rate");
  return { succeeded, n, rate: r, ci };
}

/** Validates the parsed file and returns it typed; throws on the first problem. */
export function parseQuantisation(input: unknown): Quantisation {
  const o = obj(input, "(root)");
  only(o, ["status", "expected", "source", "arms", "levels", "tests", "rates"], "(root)");
  const status = oneOf(o.status, ["blinded", "final"] as const, "status");
  const blinded = status === "blinded";
  /** A slot: null while blinded; in a final file, a result or a reason it has none. */
  function slot<T>(v: unknown, path: string, read: (x: unknown, p: string) => T, missing?: string) {
    if (blinded) {
      if (v !== null) fail(path, "must be null while the study is blinded");
      return null;
    }
    if (v === null) {
      if (!missing) fail(path, "needs a result, or a `missing` reason, in a final file");
      return null;
    }
    return read(v, path);
  }

  const s = obj(o.source, "source");
  only(s, ["repo", "commit", "design", "results"], "source");
  const commit = str(s.commit, "source.commit");
  if (!/^[0-9a-f]{40}$/.test(commit)) fail("source.commit", "must be a full 40-character SHA");
  const arms = arr(o.arms, "arms").map((x, i) => {
    const a = obj(x, `arms[${i}]`);
    only(a, ["id", "quant", "label"], `arms[${i}]`);
    return {
      id: oneOf(a.id, ARMS, `arms[${i}].id`),
      quant: str(a.quant, `arms[${i}].quant`),
      label: str(a.label, `arms[${i}].label`),
    };
  });
  const levels = arr(o.levels, "levels").map((x, i) => {
    const l = obj(x, `levels[${i}]`);
    only(l, ["id", "label"], `levels[${i}]`);
    return { id: str(l.id, `levels[${i}].id`), label: str(l.label, `levels[${i}].label`) };
  });
  unique(
    arms.map((a) => a.id),
    "arms",
  );
  unique(
    levels.map((l) => l.id),
    "levels",
  );
  const armIds = new Set<ArmId>(arms.map((a) => a.id));
  const levelIds = new Set(levels.map((l) => l.id));
  const listedArm = (v: unknown, path: string) => {
    const id = oneOf(v, ARMS, path);
    if (!armIds.has(id)) fail(path, "must name one of the file's arms");
    return id;
  };
  const tests = arr(o.tests, "tests").map((x, i): Test => {
    const path = `tests[${i}]`;
    const t = obj(x, path);
    only(t, ["id", "family", "control", "compared", "shift", "result", "missing"], path);
    const control = listedArm(t.control, `${path}.control`);
    const compared = listedArm(t.compared, `${path}.compared`);
    if (control === compared) fail(path, "must compare two different arms");
    const missing = t.missing === undefined ? undefined : str(t.missing, `${path}.missing`);
    if (blinded && missing) fail(`${path}.missing`, "is for a final file");
    return {
      id: str(t.id, `${path}.id`),
      family: oneOf(t.family, ["primary", "secondary"] as const, `${path}.family`),
      control,
      compared,
      shift: oneOf(t.shift, ["camera", "lighting"] as const, `${path}.shift`),
      result: slot(t.result, `${path}.result`, testResult, missing),
      missing,
    };
  });
  const rates = arr(o.rates, "rates").map((x, i) => {
    const path = `rates[${i}]`;
    const r = obj(x, path);
    only(r, ["arm", "level", "result", "missing"], path);
    const level = str(r.level, `${path}.level`);
    if (!levelIds.has(level)) fail(`${path}.level`, "must name a level");
    const missing = r.missing === undefined ? undefined : str(r.missing, `${path}.missing`);
    if (blinded && missing) fail(`${path}.missing`, "is for a final file");
    return {
      arm: listedArm(r.arm, `${path}.arm`),
      level,
      result: slot(r.result, `${path}.result`, rate, missing),
      missing,
    };
  });
  unique(
    tests.map((t) => t.id),
    "tests",
  );
  // Every arm at every level, once: a gap would otherwise read "pending" in a final table.
  unique(
    rates.map((r) => `${r.arm} at ${r.level}`),
    "rates",
  );
  for (const a of arms)
    for (const l of levels)
      if (!rates.some((r) => r.arm === a.id && r.level === l.id))
        fail("rates", `has no entry for ${a.id} at ${l.id}`);
  return {
    status,
    expected: str(o.expected, "expected"),
    source: {
      repo: str(s.repo, "source.repo"),
      commit,
      design: str(s.design, "source.design"),
      results: str(s.results, "source.results"),
    },
    arms,
    levels,
    tests,
    rates,
  };
}

export const QUANTISATION: Quantisation = parseQuantisation(raw);

/** The words for a decision, as the page shows them. */
export const DECISION_TEXT: Record<Decision, string> = {
  supported: "Supported: the compared arm loses more under the shift",
  "no claim": "No claim: the logit-scale estimate disagrees or cannot be estimated",
  "lost less": "The compared arm lost less",
  floor: "Floor, not read as robustness",
  "not significant": "Not significant",
};
