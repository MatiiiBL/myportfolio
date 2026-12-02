import { useState, type ReactNode } from "react";
import {
  ChartFrame,
  XAxis,
  YAxis,
  axisTicks,
  formatNumber,
  numericScale,
  seriesColor,
  tickFormatter,
  tickLabelWidth,
  X_TICK_SPACING,
  Y_TICK_SPACING,
  type NumericAxis,
  type PlotBox,
  type SeriesColor,
  type TooltipStop,
} from "../../components/charts";
import {
  CEILINGS,
  FAMILIES,
  POINTS,
  REGIMES,
  RIDGE,
  familyOf,
  pointName,
  type Family,
  type Regime,
  type RooflinePoint,
} from "./rooflineData";
import "./Roofline.css";

const X: NumericAxis = {
  type: "log",
  domain: [0.2, 500],
  label: "FLOP/byte",
  ticks: [0.3, 1, 3, 10, 30, 100, 300],
};
const Y: NumericAxis = { type: "log", domain: [0.5, 9000], label: "GFLOP/s" };

type Filter = "all" | Regime;

/** What each regime is, in one line, under the controls. */
const NOTES: Record<Filter, string> = {
  all:
    "Every op of the forward pass that does arithmetic, at the shapes it runs with. Left of " +
    "the ridge the roof is DRAM bandwidth; right of it, the MMA ceiling.",
  decode:
    "One token. A matvec does 0.5 to 1.9 FLOP per byte, so its roof is bandwidth. The one-row " +
    "rmsnorm and rope_store_kv dispatches are almost all fixed cost.",
  batch:
    "2 to 32 sequences a step: every weight read serves each of them, so the intensity grows " +
    "with the batch. From 16 rows every projection is an MMA call with a single row of tiles.",
  prefill:
    "Prompts of 16 to 512 tokens. The matmuls, at 128 and 512 rows, sit right of the ridge, " +
    "where the MMA ceiling is the roof; the flash attention crosses the ridge from 256 tokens.",
  chunk:
    "4 to 128 new rows attending to a cache of 512 or 2,048 keys: the SIMD-group kernel up to " +
    "16 rows, the MMA flash-attention kernel above.",
};

const fmt = (v: number) => formatNumber(v);

/** The kernels one call dispatches, a repeated one counted: "2 × matmul_mma_bf16_64x64 + …". */
function kernelList(p: RooflinePoint): string {
  const counts = new Map<string, number>();
  for (const k of p.kernels) counts.set(k, (counts.get(k) ?? 0) + 1);
  return [...counts].map(([k, n]) => (n > 1 ? `${n} × ${k}` : k)).join(" + ");
}

/**
 * The marker of a kernel family: a circle, a square, a triangle or a diamond, so a point's
 * family reads from its shape as well as its color, as in the repository's own plot.
 */
function Marker({
  family,
  x,
  y,
  size = 4.5,
  className,
}: {
  family: Family;
  x: number;
  y: number;
  size?: number;
  className?: string;
}): ReactNode {
  const style = { fill: seriesColor(familyOf(family).color) };
  const cls = `rl-point${className ? ` ${className}` : ""}`;
  const r = (v: number) => Number.parseFloat(v.toFixed(2));
  switch (family) {
    case "matvec":
      return <circle className={cls} cx={r(x)} cy={r(y)} r={size} style={style} />;
    case "mma":
      return (
        <rect
          className={cls}
          x={r(x - size * 0.9)}
          y={r(y - size * 0.9)}
          width={r(size * 1.8)}
          height={r(size * 1.8)}
          rx={1}
          style={style}
        />
      );
    case "attention": {
      const h = size * 1.15;
      return (
        <polygon
          className={cls}
          points={`${r(x)},${r(y - h * 1.15)} ${r(x + h)},${r(y + h * 0.75)} ${r(x - h)},${r(y + h * 0.75)}`}
          style={style}
        />
      );
    }
    default: {
      const d = size * 1.2;
      return (
        <polygon
          className={cls}
          points={`${r(x)},${r(y - d)} ${r(x + d)},${r(y)} ${r(x)},${r(y + d)} ${r(x - d)},${r(y)}`}
          style={style}
        />
      );
    }
  }
}

function FamilyKey({ family }: { family: Family }) {
  return (
    <svg className="chart-key" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <Marker family={family} x={7} y={7.5} size={4.6} className="rl-key" />
    </svg>
  );
}

/** The roofline of every op of the forward pass that does arithmetic, a regime brought forward. */
export function Roofline({ caption }: { caption: ReactNode }) {
  const [filter, setFilter] = useState<Filter>("all");
  const selected = (p: RooflinePoint) => filter === "all" || p.regime === filter;

  const controls = (
    <div className="rl-controls">
      <div className="rl-toggle" role="group" aria-label="Kernels to bring forward">
        {(["all", ...REGIMES.map((r) => r.id)] as Filter[]).map((id) => {
          const label = id === "all" ? "All" : (REGIMES.find((r) => r.id === id)?.label ?? id);
          const count = id === "all" ? POINTS.length : POINTS.filter((p) => p.regime === id).length;
          return (
            <button
              key={id}
              type="button"
              className="rl-button"
              aria-pressed={filter === id}
              onClick={() => setFilter(id)}
            >
              {label} <span className="rl-count">{count}</span>
            </button>
          );
        })}
      </div>
      <p className="rl-note" aria-live="polite">
        {NOTES[filter]}
      </p>
      <ul className="chart-legend rl-legend" aria-label="Legend">
        {FAMILIES.map((f) => (
          <li key={f.id}>
            <FamilyKey family={f.id} />
            {f.label}
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <div className="rl">
      <ChartFrame
        // A new selection is a new set of tooltip stops, so the chart starts over with it.
        key={filter}
        title="The forward pass against the M4's measured roof"
        subtitle="log–log · cold data · median of three runs · M4 MacBook Air, 10-core GPU"
        caption={caption}
        height={(w) => (w < 480 ? 340 : 400)}
        scan="xy"
        controls={controls}
        table={{
          columns: [
            "Kernel",
            "Family",
            "Kernels dispatched",
            "FLOP/byte",
            "GFLOP/s",
            "Share of roof",
            "Runs",
          ],
          rows: POINTS.map((p) => [
            pointName(p),
            familyOf(p.family).label,
            kernelList(p),
            fmt(p.intensity),
            fmt(p.gflops),
            `${p.share}%`,
            `${p.runs[0]}–${p.runs[1]}%`,
          ]),
        }}
        draw={({ width, height, active }) => {
          const top = 30;
          const bottom = height - 44;
          const yScale = numericScale(Y, Y.domain ?? [1, 1], [bottom, top]);
          const yTicks = axisTicks(Y, yScale, bottom - top, Y_TICK_SPACING);
          const yFormat = tickFormatter(Y, yTicks);
          const left = tickLabelWidth(yTicks, yFormat) + 4;
          const right = width - 12;
          const xScale = numericScale(X, X.domain ?? [1, 1], [left, right]);
          const xTicks = axisTicks(X, xScale, right - left, X_TICK_SPACING);
          const plot: PlotBox = { left, top, right, bottom };
          const [x0, x1] = X.domain ?? [1, 1];

          // The roof: the measured DRAM read slope up to the ridge, then the MMA ceiling. The FMA
          // ceiling is 3% lower, too close to draw apart at this scale; the label gives it.
          const roof = [
            [xScale(x0), yScale(x0 * CEILINGS.dramGBs)],
            [xScale(RIDGE), yScale(CEILINGS.mmaGflops)],
            [xScale(x1), yScale(CEILINGS.mmaGflops)],
          ];
          const slope = Math.atan2(
            yScale(10 * CEILINGS.dramGBs) - yScale(CEILINGS.dramGBs),
            xScale(10) - xScale(1),
          );
          const slopeAt: [number, number] = [xScale(0.24), yScale(0.24 * CEILINGS.dramGBs)];
          const narrow = width < 480;

          const visible = POINTS.filter(selected).sort(
            (a, b) => a.intensity - b.intensity || a.gflops - b.gflops,
          );
          const stops: TooltipStop[] = visible.map((p) => {
            const color: SeriesColor = familyOf(p.family).color;
            return {
              x: xScale(p.intensity),
              y: yScale(p.gflops),
              title: pointName(p),
              rows: [
                { label: "GFLOP/s", value: fmt(p.gflops), color, mark: "bar" },
                { label: "FLOP/byte", value: fmt(p.intensity), color, mark: "bar" },
                {
                  label: p.unstable
                    ? `of its roof (runs ${p.runs[0]}–${p.runs[1]}%)`
                    : "of its roof",
                  value: `${p.share}%`,
                  color,
                  mark: "bar",
                },
                { label: kernelList(p), value: `${fmt(p.us)} µs`, color, mark: "bar" },
              ],
            };
          });
          const current = active === null ? undefined : stops[active];
          const dimmed = POINTS.filter((p) => !selected(p));

          return {
            stops,
            marks: (
              <>
                <YAxis scale={yScale} ticks={yTicks} format={yFormat} plot={plot} label={Y.label} />
                <XAxis
                  scale={xScale}
                  ticks={xTicks}
                  format={tickFormatter(X, xTicks)}
                  plot={plot}
                  label={X.label}
                  width={width}
                />
                <polyline
                  className="rl-roof"
                  points={roof.map(([x, y]) => `${x?.toFixed(2)},${y?.toFixed(2)}`).join(" ")}
                />
                <text
                  className="rl-roof-label"
                  x={right}
                  y={yScale(CEILINGS.mmaGflops) - 8}
                  textAnchor="end"
                >
                  {narrow ? "MMA 3.64 TFLOP/s" : "fp32 MMA 3.64 TFLOP/s (FMA 3.54)"}
                </text>
                <text
                  className="rl-roof-label"
                  transform={`translate(${slopeAt[0].toFixed(2)} ${slopeAt[1].toFixed(2)}) rotate(${((slope * 180) / Math.PI).toFixed(2)})`}
                  y={-7}
                >
                  DRAM {CEILINGS.dramGBs.toFixed(1)} GB/s
                </text>
                <g className="rl-dimmed">
                  {dimmed.map((p) => (
                    <Marker
                      key={p.case}
                      family={p.family}
                      x={xScale(p.intensity)}
                      y={yScale(p.gflops)}
                    />
                  ))}
                </g>
                <g>
                  {visible.map((p) => (
                    <Marker
                      key={p.case}
                      family={p.family}
                      x={xScale(p.intensity)}
                      y={yScale(p.gflops)}
                    />
                  ))}
                </g>
                {current && (
                  <circle
                    className="chart-focus-ring"
                    cx={current.x.toFixed(2)}
                    cy={current.y.toFixed(2)}
                    r={9}
                  />
                )}
              </>
            ),
          };
        }}
      />
    </div>
  );
}
