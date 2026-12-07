import type { ReactNode } from "react";
import {
  ChartFrame,
  Dot,
  ReferenceLine,
  XAxis,
  axisTicks,
  numericScale,
  type PlotBox,
  type TooltipRow,
  type TooltipStop,
} from "../../components/charts";
import { CHART_FONT_SIZE } from "../../components/charts/scales";
import { SourceLink } from "../../components/SourceLink";
import { PERF_GROUPS, PERF_SOURCE, claim, pairsWon, range, type PerfItem } from "./perf";
import "./PerfForest.css";

// A forest plot of the paired run of 2026-12-06: one row per configuration, the median paired
// speed ratio as a dot and its bootstrap 95% CI as a bar, on a log axis with a line at 1.0.
// Labels sit beside the bars on a wide panel and above them on a phone.

const AXIS = {
  type: "log" as const,
  domain: [0.95, 1.4] as [number, number],
  ticks: [1, 1.1, 1.2, 1.3, 1.4],
};
const WIDE = 600;
const LABEL_WIDTH = 270;
const TOP = 22;
const GROUP_HEIGHT = 30;
const BOTTOM = 44;
const CAP = 5;

const rowHeight = (wide: boolean) => (wide ? 28 : 40);
const rowCount = PERF_GROUPS.reduce((n, g) => n + g.items.length, 0);

function f(v: number) {
  return v.toFixed(1);
}

function tooltipRows(item: PerfItem, ratio: string): TooltipRow[] {
  const { row } = item;
  if (item.show === "none") {
    return [
      { label: "result", value: "no measurable difference", color: "muted", mark: "line" },
      { label: "95% CI", value: "includes 1.0", color: "muted", mark: "line" },
    ];
  }
  const faster = { label: "faster in", value: `${pairsWon(row)} of ${row.n} pairs` };
  if (item.show === "range") {
    return [
      { label: "95% CI", value: range(row), color: 1, mark: "line" },
      { label: "quoted as", value: "a range: wide CI, order effect", color: "muted", mark: "line" },
      { ...faster, color: "muted", mark: "line" },
    ];
  }
  return [
    { label: ratio, value: claim(row), color: 1, mark: "line" },
    { ...faster, color: "muted", mark: "line" },
  ];
}

export function PerfForest() {
  const table = {
    columns: ["Configuration", "Speed ratio", "95% CI", "Faster in (of 40 pairs)"],
    rows: PERF_GROUPS.flatMap((g) =>
      g.items.map((item) => {
        const name = `${g.title}: ${item.label} (${g.ratio})`;
        const { row } = item;
        if (item.show === "none") return [name, "no measurable difference", "includes 1.0", "–"];
        if (item.show === "range") return [name, "range only", range(row), `${pairsWon(row)}`];
        return [
          name,
          `${row.table.median}×`,
          `${row.table.ciLo}–${row.table.ciHi}`,
          `${pairsWon(row)}`,
        ];
      }),
    ),
  };

  return (
    <ChartFrame
      title="What survived 40 paired trials"
      subtitle="speed ratio · median of 40 pairs · bootstrap 95% CI · log scale · Apple M4, loaded"
      table={table}
      scan="y"
      height={(width) =>
        TOP + PERF_GROUPS.length * GROUP_HEIGHT + rowCount * rowHeight(width >= WIDE) + BOTTOM
      }
      caption={
        <>
          Each dot is a configuration&apos;s median speed ratio over 40 paired trials and the bar
          its bootstrap 95% confidence interval; right of the dashed line is faster. The first three
          groups divide the new build by the base; the last compares the bf16 KV cache with the f32
          one inside the new build. The control is drawn hollow: its interval includes 1.0. The
          ctx-4096, 10-thread decode bar has no dot, because its interval is wide and depended on
          which build ran first, so only the range is quoted. Source:{" "}
          <SourceLink
            repo="https://github.com/MatiiiBL/LLM-inference-engine"
            commit={PERF_SOURCE.commit}
            file={PERF_SOURCE.csv}
          />
          .
        </>
      }
      draw={({ width, height, active }) => {
        const wide = width >= WIDE;
        const rh = rowHeight(wide);
        const plot: PlotBox = {
          left: wide ? LABEL_WIDTH : 4,
          top: 0,
          right: width - 12,
          bottom: height - BOTTOM,
        };
        const x = numericScale(AXIS, AXIS.domain, [plot.left, plot.right]);
        const ticks = axisTicks(AXIS, x, plot.right - plot.left, 56);
        const stops: TooltipStop[] = [];
        const marks: ReactNode[] = [];
        let y = TOP;
        PERF_GROUPS.forEach((group, g) => {
          marks.push(
            <g key={group.title}>
              {g > 0 && <line className="chart-grid" x1={0} x2={width} y1={f(y)} y2={f(y)} />}
              <text className="mm-perf-group" x={0} y={f(y + 20)}>
                {group.title}
              </text>
            </g>,
          );
          y += GROUP_HEIGHT;
          for (const item of group.items) {
            const { row } = item;
            const cy = wide ? y + rh / 2 : y + 27;
            const ly = wide ? cy + 4 : y + CHART_FONT_SIZE;
            const lo = x(row.ciLo);
            const hi = x(row.ciHi);
            const mid = item.show === "range" ? (lo + hi) / 2 : x(row.median);
            const i = stops.length;
            stops.push({
              x: mid,
              y: cy,
              title: `${group.title}: ${item.label}`,
              rows: tooltipRows(item, group.ratio),
            });
            const muted = item.show === "none";
            const note = muted ? "no measurable difference" : row.ciHi < 1 ? "slower" : undefined;
            marks.push(
              <g
                key={row.config}
                className={
                  active !== null && active !== i ? "mm-perf-row is-dimmed" : "mm-perf-row"
                }
              >
                <text className="chart-category mm-perf-label" x={0} y={f(ly)}>
                  {item.label}
                </text>
                <g className={muted ? "mm-perf-ci is-muted" : "mm-perf-ci"}>
                  <line x1={f(lo)} x2={f(hi)} y1={f(cy)} y2={f(cy)} />
                  <line x1={f(lo)} x2={f(lo)} y1={f(cy - CAP)} y2={f(cy + CAP)} />
                  <line x1={f(hi)} x2={f(hi)} y1={f(cy - CAP)} y2={f(cy + CAP)} />
                </g>
                {item.show === "ratio" && <Dot x={mid} y={cy} color={1} r={5} />}
                {muted && <circle className="mm-perf-open" cx={f(mid)} cy={f(cy)} r={4.5} />}
                {note && (
                  <text className="chart-value mm-perf-note" x={f(hi + 10)} y={f(cy + 4)}>
                    {note}
                  </text>
                )}
              </g>,
            );
            y += rh;
          }
        });
        return {
          stops,
          marks: (
            <>
              <XAxis
                scale={x}
                ticks={ticks}
                format={(v) => `${v.toFixed(1)}×`}
                plot={plot}
                width={width}
                label="speed ratio, log scale"
              />
              <ReferenceLine orientation="vertical" at={x(1)} label="no change" plot={plot} />
              {marks}
            </>
          ),
        };
      }}
    />
  );
}
