import { averagePapersPerMinute, papersPerMinute, type Sample } from "./sim/pipeline";

/**
 * The top of the papers-per-minute chart: a tenth above the highest value either of its lines
 * reaches in any of the runs given. LiveChart flattens a value above the top onto it, so pass
 * every run the chart draws: the one shown and, once the visitor has sent SIGKILL, the same run
 * without the kill, so that the axis does not shrink under the lines already on screen.
 */
export function papersChartTop(...runs: Sample[][]): number {
  let peak = 1;
  for (const samples of runs) {
    for (const v of papersPerMinute(samples)) peak = Math.max(peak, v);
    for (const v of averagePapersPerMinute(samples)) peak = Math.max(peak, v);
  }
  return peak * 1.1;
}
