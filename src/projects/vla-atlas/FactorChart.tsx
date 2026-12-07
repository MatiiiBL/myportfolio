import { useState } from "react";
import {
  ChartFrame,
  Dot,
  ReferenceLine,
  YAxis,
  axisTicks,
  bandScale,
  numericScale,
  Y_TICK_SPACING,
  type PlotBox,
  type TooltipStop,
} from "../../components/charts";
import { CHART_FONT_SIZE } from "../../components/charts/scales";
import { SourceLink } from "../../components/SourceLink";
import { RESULTS, ciText, deltaCiText, pct, pText, ptsText, stockLevel, type Factor } from "./data";
import "./FactorChart.css";

// The signature visualization: success rate at each level of one factor, with its Wilson 95%
// interval, against the stock scene. One factor at a time; the buttons above switch it.

const Y_AXIS = { type: "linear" as const, domain: [0, 1] as [number, number] };

function f(v: number) {
  return v.toFixed(1);
}

export function FactorChart({ factors }: { factors: Factor[] }) {
  const [selected, setSelected] = useState(factors[0]?.id ?? "");
  const factor = factors.find((x) => x.id === selected) ?? factors[0];
  if (!factor) return null;
  const stock = stockLevel(factor.levels);
  const categories = factor.levels.map((l) => l.label);

  const table = {
    columns: ["Level", "Succeeded", "Success (Wilson 95%)", "Against stock (95% CI)", "p (Holm)"],
    rows: factor.levels.map((l) => [
      l === stock ? `${l.label} (stock)` : l.label,
      `${l.succeeded} of ${l.n}`,
      `${pct(l.rate)} (${ciText(l.ci)})`,
      l.deltaPts === undefined || !l.deltaCi
        ? "stock"
        : `${ptsText(l.deltaPts)} (${deltaCiText(l.deltaCi)})`,
      l.p === undefined ? "–" : `${pText(l.p)} (${l.pHolm === undefined ? "–" : pText(l.pHolm)})`,
    ]),
  };

  const controls = (
    <div className="vla-switch" role="group" aria-label="Factor shown in the chart">
      {factors.map((x) => (
        <button
          key={x.id}
          type="button"
          className="vla-switch-button"
          aria-pressed={x.id === factor.id}
          onClick={() => setSelected(x.id)}
        >
          {x.id}
        </button>
      ))}
    </div>
  );

  return (
    <ChartFrame
      title={`Success rate by level: ${factor.name}`}
      subtitle={`${factor.layouts} layouts × ${factor.seeds} seeds · ${factor.episodes} episodes · run ${factor.run}`}
      controls={controls}
      table={table}
      height={300}
      scan="x"
      caption={
        <>
          Each dot is the share of episodes that succeeded at that level; the bar through it is the
          Wilson 95% interval. The dashed line is the stock scene ({stock.label}, {pct(stock.rate)}
          ), drawn hollow. {factor.verdict} Source:{" "}
          {factor.uncommitted ?? (
            <SourceLink
              repo="https://github.com/MatiiiBL/vla-atlas"
              commit={RESULTS.source.commit}
              file={`results/${factor.run}/analysis.json`}
            />
          )}
          .
        </>
      }
      draw={({ width, height, active }) => {
        const plot: PlotBox = { left: 44, top: 30, right: width - 8, bottom: height - 44 };
        const y = numericScale(Y_AXIS, Y_AXIS.domain, [plot.bottom, plot.top]);
        const ticks = axisTicks(Y_AXIS, y, plot.bottom - plot.top, Y_TICK_SPACING);
        const band = bandScale(categories, [plot.left, plot.right]);
        const stops: TooltipStop[] = [];
        const marks = factor.levels.map((l, i) => {
          const cx = (band(l.label) ?? 0) + band.bandwidth() / 2;
          const isStock = l === stock;
          stops.push({
            x: cx,
            y: y(l.ci[1]),
            title: isStock ? `${l.label} (stock)` : l.label,
            rows: [
              {
                label: "success",
                value: `${pct(l.rate)} (${l.succeeded}/${l.n})`,
                color: 1,
                mark: "bar",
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
          });
          // Two-word labels ("green, said") wrap onto two lines so they fit under a phone's bands.
          const lines = l.label.split(", ");
          if (isStock) lines.push("stock");
          return (
            <g key={l.label} className={active !== null && active !== i ? "is-dimmed" : undefined}>
              <line
                className="vla-ci"
                x1={f(cx)}
                x2={f(cx)}
                y1={f(y(l.ci[0]))}
                y2={f(y(l.ci[1]))}
              />
              <line
                className="vla-ci"
                x1={f(cx - 6)}
                x2={f(cx + 6)}
                y1={f(y(l.ci[0]))}
                y2={f(y(l.ci[0]))}
              />
              <line
                className="vla-ci"
                x1={f(cx - 6)}
                x2={f(cx + 6)}
                y1={f(y(l.ci[1]))}
                y2={f(y(l.ci[1]))}
              />
              {isStock ? (
                <circle className="vla-stock-dot" cx={f(cx)} cy={f(y(l.rate))} r={5} />
              ) : (
                <Dot x={cx} y={y(l.rate)} color={1} r={5} />
              )}
              <text className="chart-value" x={f(cx + 9)} y={f(y(l.rate) + 4)}>
                {pct(l.rate)}
              </text>
              <text
                className="chart-category"
                textAnchor="middle"
                y={plot.bottom + CHART_FONT_SIZE + 6}
              >
                {lines.map((line, k) => (
                  <tspan key={line} x={f(cx)} dy={k === 0 ? 0 : CHART_FONT_SIZE + 2}>
                    {line}
                  </tspan>
                ))}
              </text>
            </g>
          );
        });
        return {
          stops,
          marks: (
            <>
              <YAxis
                scale={y}
                ticks={ticks}
                format={(v) => `${Math.round(v * 100)}%`}
                plot={plot}
                label="episodes that succeeded"
              />
              <ReferenceLine
                orientation="horizontal"
                at={y(stock.rate)}
                label="stock"
                plot={plot}
              />
              {marks}
            </>
          ),
        };
      }}
    />
  );
}
