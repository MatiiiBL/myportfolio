import type { ReactNode } from "react";
import {
  ChartFrame,
  Dot,
  LineMark,
  XAxis,
  YAxis,
  axisTicks,
  numericScale,
  seriesColor,
  textWidth,
  Y_TICK_SPACING,
  type NumericAxis,
  type PlotBox,
  type SeriesColor,
  type TooltipStop,
} from "../../../components/charts";
import { ciText, deltaCiText, pct, pText, ptsText, type Level } from "../data";
import "../FactorChart.css";

// Success rate against a numeric level (the camera's orbit angle, the lighting scale) for one or
// more runs of the same factor, each point with its Wilson 95% interval. Built in ChartFrame from
// the shared primitives (docs/site.md, section 6): a legend, direct labels at the line ends when
// they fit, a tooltip on every point and a data table for screen readers.

export interface RatePoint {
  /** Position on the x axis: degrees, or the lighting scale. */
  x: number;
  level: Level;
}

export interface RateSeries {
  id: string;
  /** The legend's and the table's name for the run. */
  label: string;
  /** A short name at the line's end, e.g. "first run". */
  short: string;
  color: SeriesColor;
  points: RatePoint[];
}

interface RateChartProps {
  title: string;
  subtitle?: string;
  caption: ReactNode;
  series: RateSeries[];
  x: NumericAxis & { domain: [number, number]; ticks: number[]; format: (v: number) => string };
}

const Y_AXIS: NumericAxis = { type: "linear", domain: [0, 1] };
/** Two series at the same x are drawn this far apart, so their intervals do not overlap. */
const DODGE = 5;

const f = (v: number) => v.toFixed(1);

export function RateChart({ title, subtitle, caption, series, x }: RateChartProps) {
  const table = {
    columns: ["Run and level", "Succeeded", "Success (Wilson 95%)", "Against stock (95% CI)"],
    rows: series.flatMap((s) =>
      s.points.map((p) => [
        `${s.label}: ${x.format(p.x)}${p.level.deltaPts === undefined ? " (stock)" : ""}`,
        `${p.level.succeeded} of ${p.level.n}`,
        `${pct(p.level.rate)} (${ciText(p.level.ci)})`,
        p.level.deltaPts === undefined || !p.level.deltaCi
          ? "stock"
          : `${ptsText(p.level.deltaPts)} (${deltaCiText(p.level.deltaCi)}), p ${p.level.p === undefined ? "–" : pText(p.level.p)}, Holm ${p.level.pHolm === undefined ? "–" : pText(p.level.pHolm)}`,
      ]),
    ),
  };

  return (
    <ChartFrame
      title={title}
      subtitle={subtitle}
      caption={caption}
      legend={series.map((s) => ({ label: s.label, color: s.color, mark: "line" as const }))}
      table={table}
      height={(width) => (width < 480 ? 280 : 320)}
      scan="xy"
      draw={({ width, height, active }) => {
        const widestEnd = Math.max(...series.map((s) => textWidth(s.short))) + 16;
        const showEnds = widestEnd <= width * 0.22;
        const plot: PlotBox = {
          left: 44,
          top: 30,
          right: width - (showEnds ? widestEnd : 16),
          bottom: height - 44,
        };
        const y = numericScale(Y_AXIS, [0, 1], [plot.bottom, plot.top]);
        const yTicks = axisTicks(Y_AXIS, y, plot.bottom - plot.top, Y_TICK_SPACING);
        // Inset the x range so the dots and intervals at the ends stay inside the plot.
        const xs = numericScale(x, x.domain, [plot.left + 14, plot.right - 10]);
        const xTicks = axisTicks(x, xs, plot.right - plot.left);
        // With two series, each is shifted by the same amount at every point, so the spacing
        // along x stays true within a line and their intervals do not overlap where both have a
        // point.
        const offset = (si: number) => (series.length > 1 ? (si === 0 ? -DODGE : DODGE) : 0);
        const px = (si: number, v: number) => xs(v) + offset(si);
        const rightmost = series.length > 1 ? DODGE : 0;

        const stops: TooltipStop[] = series
          .flatMap((s, si) => s.points.map((p) => ({ s, si, p })))
          .sort((a, b) => a.p.x - b.p.x || a.si - b.si)
          .map(({ s, si, p }) => {
            const l = p.level;
            const stock = l.deltaPts === undefined;
            return {
              x: px(si, p.x),
              y: y(l.rate),
              title: `${s.label} · ${x.format(p.x)}${stock ? " (stock)" : ""}`,
              rows: [
                {
                  label: "succeeded",
                  value: `${pct(l.rate)} (${l.succeeded}/${l.n})`,
                  color: s.color,
                  mark: "line" as const,
                },
                { label: "Wilson 95%", value: ciText(l.ci), color: "muted", mark: "line" },
                ...(l.deltaPts !== undefined && l.deltaCi
                  ? [
                      {
                        label: "vs stock",
                        value: `${ptsText(l.deltaPts)} (${deltaCiText(l.deltaCi)})`,
                        color: "muted" as const,
                        mark: "line" as const,
                      },
                    ]
                  : []),
                ...(l.pHolm !== undefined
                  ? [
                      {
                        label: "Holm p",
                        value: pText(l.pHolm),
                        color: "muted" as const,
                        mark: "line" as const,
                      },
                    ]
                  : []),
              ],
            };
          });
        const current = active === null ? undefined : stops[active];

        const ends = series
          .map((s) => {
            const last = s.points[s.points.length - 1];
            // Every label starts past the marks of all series at its x, not only its own.
            return last ? { s, x: xs(last.x) + rightmost, y: y(last.level.rate) } : null;
          })
          .filter((e) => e !== null)
          .sort((a, b) => a.y - b.y);
        const endsFit = ends.every((e, i) => i === 0 || e.y - (ends[i - 1]?.y ?? 0) >= 14);

        return {
          stops,
          marks: (
            <>
              <YAxis
                scale={y}
                ticks={yTicks}
                format={(v) => `${Math.round(v * 100)}%`}
                plot={plot}
                label="episodes that succeeded"
              />
              <XAxis
                scale={xs}
                ticks={xTicks}
                format={x.format}
                plot={plot}
                label={x.label}
                width={width}
              />
              {series.map((s, si) => (
                <g key={s.id}>
                  <LineMark
                    color={s.color}
                    points={s.points.map((p) => [px(si, p.x), y(p.level.rate)])}
                  />
                  {s.points.map((p) => {
                    const cx = px(si, p.x);
                    const [lo, hi] = p.level.ci;
                    return (
                      <g key={p.x}>
                        <line
                          className="vla-ci"
                          x1={f(cx)}
                          x2={f(cx)}
                          y1={f(y(lo))}
                          y2={f(y(hi))}
                        />
                        <line
                          className="vla-ci"
                          x1={f(cx - 4)}
                          x2={f(cx + 4)}
                          y1={f(y(lo))}
                          y2={f(y(lo))}
                        />
                        <line
                          className="vla-ci"
                          x1={f(cx - 4)}
                          x2={f(cx + 4)}
                          y1={f(y(hi))}
                          y2={f(y(hi))}
                        />
                        {p.level.deltaPts === undefined ? (
                          <circle
                            className="vla-stock-dot"
                            cx={f(cx)}
                            cy={f(y(p.level.rate))}
                            r={4.5}
                            style={{ stroke: seriesColor(s.color) }}
                          />
                        ) : (
                          <Dot x={cx} y={y(p.level.rate)} color={s.color} r={4.5} />
                        )}
                      </g>
                    );
                  })}
                </g>
              ))}
              {current && (
                <circle className="chart-focus-ring" cx={f(current.x)} cy={f(current.y)} r={8} />
              )}
              {showEnds &&
                endsFit &&
                ends.map((e) => (
                  <text key={e.s.id} className="chart-end-label" x={f(e.x + 10)} y={f(e.y + 4)}>
                    {e.s.short}
                  </text>
                ))}
            </>
          ),
        };
      }}
    />
  );
}
