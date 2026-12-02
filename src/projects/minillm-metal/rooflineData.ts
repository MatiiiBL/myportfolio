import type { SeriesColor } from "../../components/charts";
import data from "./data/roofline.json";

// The roofline's data and the pure parts of its drawing: the measured ceilings, the roof at an
// intensity, and how the kernels are grouped (data/SOURCE.md).

export type Family = "matvec" | "mma" | "attention" | "other";
export type Regime = "decode" | "batch" | "prefill" | "chunk";

export interface RooflinePoint {
  case: string;
  regime: Regime;
  op: string;
  shape: string;
  dtype: string;
  kernels: string[];
  family: Family;
  /** Algorithmic FLOP per byte. */
  intensity: number;
  /** Median time per call, µs. */
  us: number;
  /** Achieved GFLOP/s. */
  gflops: number;
  /** The row's roof in GFLOP/s: min(intensity × DRAM bandwidth, its compute ceiling). */
  roof: number;
  /** Share of the roof, percent. */
  share: number;
  /** The lowest and highest share of the three runs, percent. */
  runs: [number, number];
  /** Highest run median over lowest. */
  spread: number;
  /** The runs disagree by more than 1.15×. */
  unstable: boolean;
}

export const CEILINGS = data.ceilings;
export const POINTS = data.points as RooflinePoint[];

/** Where the DRAM slope meets the MMA ceiling, in FLOP/byte. */
export const RIDGE = CEILINGS.mmaGflops / CEILINGS.dramGBs;

/** The roof at an intensity: the DRAM slope, then the compute ceiling. */
export function roofAt(intensity: number, peak: number = CEILINGS.mmaGflops): number {
  return Math.min(intensity * CEILINGS.dramGBs, peak);
}

/**
 * A row's compute ceiling, as tools/roofline.py judges it: the MMA ceiling for a row that
 * dispatches any kernel named *mma* (on the matrix units), the FMA ceiling otherwise.
 */
export function peakFor(point: RooflinePoint): number {
  return point.kernels.some((k) => k.includes("mma")) ? CEILINGS.mmaGflops : CEILINGS.fmaGflops;
}

/** The kernel families in tools/roofline.py's order, with the plot's colors and marker shapes. */
export const FAMILIES: { id: Family; label: string; color: SeriesColor }[] = [
  { id: "matvec", label: "matvec", color: 1 },
  { id: "mma", label: "SIMD-group MMA matmul", color: 2 },
  { id: "attention", label: "attention", color: 3 },
  { id: "other", label: "rmsnorm, rope_store_kv", color: "muted" },
];

export function familyOf(id: Family) {
  const found = FAMILIES.find((f) => f.id === id);
  if (!found) throw new Error(`unknown kernel family ${id}`);
  return found;
}

export const REGIMES: { id: Regime; label: string }[] = [
  { id: "decode", label: "Decode" },
  { id: "batch", label: "Batched decode" },
  { id: "prefill", label: "Prefill" },
  { id: "chunk", label: "Prefill chunks" },
];

const FORMAT: Record<string, string> = { bf16: "BF16", q8_0: "Q8_0", f32: "F32" };

/**
 * A short name for a point: "decode qkv, m = 1, BF16", "prefill attention, 512 rows over 512
 * keys", "batched attention, 16 sequences at context 128".
 */
export function pointName(p: RooflinePoint): string {
  const regime = p.regime === "batch" ? "batched" : p.regime === "chunk" ? "chunk" : p.regime;
  const format = FORMAT[p.dtype] ?? p.dtype;
  if (p.op === "attention") {
    const ctx = /ctx(\d+)/.exec(p.shape)?.[1] ?? "?";
    const rows = /\.n(\d+)/.exec(`.${p.shape}`)?.[1] ?? "?";
    const seqs = /\.b(\d+)/.exec(`.${p.shape}`)?.[1];
    if (seqs) return `${regime} attention, ${seqs} sequences at context ${ctx}`;
    if (rows === "1") return `${regime} attention, context ${ctx}`;
    return `${regime} attention, ${rows} rows over ${ctx} keys`;
  }
  const m = /^m(\d+)$/.exec(p.shape)?.[1] ?? p.shape;
  const dtype = p.op === "rmsnorm" || p.op === "rope_store_kv" ? "" : `, ${format}`;
  return `${regime} ${p.op}, m = ${m}${dtype}`;
}
