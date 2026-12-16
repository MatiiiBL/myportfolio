import { Section } from "../../components/Section";
import { SourceLink } from "../../components/SourceLink";
import { TableRegion } from "../../components/TableRegion";
import "../../components/ProjectPage.css";
import "./FactorChart.css";
import { FactorChart } from "./FactorChart";
import {
  RESULTS,
  ciText,
  deltaCiText,
  pct,
  pText,
  ptsText,
  stockLevel,
  type Factor,
  type Level,
  type MirrorPair,
} from "./data";

// The vla-atlas page body, inside ProjectLayout (docs/site.md, "Project pages"). Every number is
// rendered from data/results.json (see data/SOURCE.md), so final results drop in by editing that
// file. Sources link to the public repository at the commit in data/SOURCE.md, except the camera
// confirmation run's results, which are not committed there yet and are named, not linked.

const { factors, pending, task, source } = RESULTS;
const REPO = "https://github.com/MatiiiBL/vla-atlas";
// Branch MatiiiBL/camera-robust-finetune, named in data/SOURCE.md: its PLAN.md:257-258 counts the
// checkpoint's parameters.
const FINETUNE_COMMIT = "f29cea0d6bf24d60c31e15158cdbd9d278158991";
// The default branch on 2026-12-15, named in data/SOURCE.md: its analyse.py applies the plan's Holm
// correction to the two direction trends, and its README gives the corrected values.
const DOCS_COMMIT = "0dcc53b9e8ee7d2b6402c80e76ce347e1db5b642";
const STATUS_LABEL = { pending: "Pending", scheduled: "Scheduled", done: "Done" } as const;
const camera1 = factors.find((f) => f.id === "camera1");
const camera2 = factors.find((f) => f.id === "camera2");
/** The camera confirmation run's analysis, fixed in advance: PLAN.md:213-229 at the source commit. */
const planLink = (
  <SourceLink repo={REPO} commit={source.commit} file="PLAN.md" line={[213, 229]}>
    PLAN.md:213-229
  </SourceLink>
);

function LevelTable({ caption, levels }: { caption: string; levels: Level[] }) {
  const stock = stockLevel(levels);
  return (
    <TableRegion label={caption}>
      <table className="project-table">
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Level</th>
            <th scope="col">Succeeded</th>
            <th scope="col">Success (Wilson 95%)</th>
            <th scope="col">Against stock (95% CI)</th>
            <th scope="col">p (Holm)</th>
          </tr>
        </thead>
        <tbody>
          {levels.map((l) => (
            <tr key={l.label}>
              <th scope="row">{l === stock ? `${l.label} (stock)` : l.label}</th>
              <td>
                {l.succeeded} / {l.n}
              </td>
              <td>
                <strong>{pct(l.rate)}</strong> ({ciText(l.ci)})
              </td>
              <td>
                {l.deltaPts === undefined || !l.deltaCi
                  ? "–"
                  : `${ptsText(l.deltaPts)} (${deltaCiText(l.deltaCi)})`}
              </td>
              <td>
                {l.p === undefined
                  ? "–"
                  : `${pText(l.p)} (${l.pHolm === undefined ? "–" : pText(l.pHolm)})`}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableRegion>
  );
}

/** "14 layouts fall, 5 rise and 1 stays flat", from a trend's counts. */
function layoutCounts(t: {
  layoutsFalling?: number;
  layoutsRising?: number;
  layoutsFlat?: number;
}) {
  if (t.layoutsFalling === undefined) return "";
  const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
  return (
    [
      n(t.layoutsFalling, "layout falls", "layouts fall"),
      n(t.layoutsRising ?? 0, "rises", "rise"),
    ].join(", ") + ` and ${n(t.layoutsFlat ?? 0, "stays", "stay")} flat`
  );
}

function MirrorTable({ factor, pairs }: { factor: Factor; pairs: MirrorPair[] }) {
  const rate = (label: string) => factor.levels.find((l) => l.label === label);
  const caption = "Secondary: each angle against its mirror image";
  return (
    <TableRegion label={caption}>
      <table className="project-table">
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Angles</th>
            <th scope="col">Success at −θ</th>
            <th scope="col">Success at +θ</th>
            <th scope="col">+θ against −θ (95% CI)</th>
            <th scope="col">p (Holm)</th>
          </tr>
        </thead>
        <tbody>
          {pairs.map((m) => {
            const a = rate(m.a);
            const b = rate(m.b);
            return (
              <tr key={`${m.a}/${m.b}`}>
                <th scope="row">
                  {m.b} against {m.a}
                </th>
                <td>{a ? `${pct(a.rate)} (${a.succeeded} / ${a.n})` : "–"}</td>
                <td>{b ? `${pct(b.rate)} (${b.succeeded} / ${b.n})` : "–"}</td>
                <td>
                  {ptsText(m.deltaPts)} ({deltaCiText(m.deltaCi)})
                </td>
                <td>
                  {pText(m.p)} ({pText(m.pHolm)})
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </TableRegion>
  );
}

/** The secondary analyses of a confirmation run: each direction alone, and mirror pairs. */
function Secondary({ factor }: { factor: Factor }) {
  const { directionTrends, mirror } = factor;
  const earlier = factors.find((f) => f.id === factor.confirmation?.of);
  const stock = stockLevel(factor.levels);
  const earlierStock = earlier ? stockLevel(earlier.levels) : undefined;
  if (!directionTrends && !mirror) return null;
  return (
    <>
      <div className="project-prose">
        <p>
          <strong>
            Secondary and exploratory: in this run, the direction of the turn mattered.
          </strong>{" "}
          The plan named these tests in advance too, but only the primary test decides the
          confirmation.
        </p>
        {directionTrends?.map((d) => (
          <p key={d.direction}>
            Turning the camera one way only ({d.label}): trend p = {pText(d.p)}, {pText(d.pHolm)}{" "}
            after Holm correction
            {d.layoutsFalling !== undefined && `; ${layoutCounts(d)}`}.
          </p>
        ))}
        {directionTrends && (
          <p>
            The plan corrects the two direction trends together with Holm&apos;s method. The
            analysis this page was built from wrote no Holm value for them, so the page computes it;
            the repository&apos;s analysis script now does the same, and its README gives the same
            values. Sources:{" "}
            <SourceLink
              repo={REPO}
              commit={DOCS_COMMIT}
              file="scripts/analyse.py"
              line={[129, 131]}
            >
              scripts/analyse.py:129-131
            </SourceLink>
            ,{" "}
            <SourceLink repo={REPO} commit={DOCS_COMMIT} file="README.md" line={[539, 541]}>
              README.md:539-541
            </SourceLink>
            .
          </p>
        )}
      </div>
      {mirror && <MirrorTable factor={factor} pairs={mirror} />}
      <div className="project-prose">
        <p>
          A confound named in the plan before the run: at −30° the cabinet sits closer to the middle
          of the image and covers more of the table, though not the bowls or the plate. A difference
          between directions could come from what is in view rather than from the angle. Source:{" "}
          {planLink}.
        </p>
        {earlier && earlierStock && (
          <p>
            Stock success also differed between the two camera runs, on the same {factor.layouts}{" "}
            layouts with different seeds: {earlierStock.succeeded} of {earlierStock.n} (
            {pct(earlierStock.rate)}) in <code>{earlier.run}</code>, {stock.succeeded} of {stock.n}{" "}
            ({pct(stock.rate)}) in <code>{factor.run}</code>.
          </p>
        )}
      </div>
    </>
  );
}

function FactorResults({ factor }: { factor: Factor }) {
  const { trend, replication, pooledSaidVsUnsaid, earlierRun, confirmation } = factor;
  const checkedBy = factors.find((f) => f.confirmation?.of === factor.id);
  const minHolm = Math.min(...factor.levels.map((l) => l.pHolm ?? 1));
  return (
    <>
      <h3 className="project-subhead">{factor.name}</h3>
      {confirmation && trend?.preregistered && (
        <div className="project-prose">
          <p>
            <strong>
              The pre-registered test {confirmation.confirmed ? "confirmed" : "did not confirm"} a
              camera effect (p = {pText(trend.p)}).
            </strong>{" "}
            The plan fixed the primary test before the run: the trend in success over the size of
            the rotation (0, 10, 20 and 30°, both directions together), with a sign-flip permutation
            over the {factor.layouts} initial states, two-sided at 0.05. The effect counts as
            confirmed only if that trend is significant and falling. Here {layoutCounts(trend)}. No
            single angle differs from stock after Holm correction either (smallest Holm p ={" "}
            {pText(minHolm)}). Source: {planLink}.
          </p>
        </div>
      )}
      <LevelTable
        caption={`${factor.name}: ${factor.layouts} layouts × ${factor.seeds} seeds`}
        levels={factor.levels}
      />
      <div className="project-prose">
        {!confirmation && <p>{factor.verdict}</p>}
        {trend && !trend.preregistered && (
          <p>
            Trend test over layouts: p = {pText(trend.p)}
            {trend.layoutsFalling !== undefined && `; ${layoutCounts(trend)}`}.
            {trend.posthoc &&
              (checkedBy?.confirmation
                ? ` I chose this test after seeing the data, so it is exploratory, and the confirmation run above ${checkedBy.confirmation.confirmed ? "confirmed" : "did not confirm"} it.`
                : " I chose this test after seeing the data, so it is exploratory.")}
          </p>
        )}
        {pooledSaidVsUnsaid && (
          <p>
            Naming the color against not naming it, pooled over colors:{" "}
            {ptsText(pooledSaidVsUnsaid.deltaPts)} ({deltaCiText(pooledSaidVsUnsaid.deltaCi)}), p ={" "}
            {pText(pooledSaidVsUnsaid.p)}, uncorrected.
          </p>
        )}
        {earlierRun && (
          <p>
            An earlier run on {earlierRun.layouts} layouts × {earlierRun.seeds} seeds (
            {earlierRun.episodes} episodes, <code>{earlierRun.run}</code>): {earlierRun.note}.
          </p>
        )}
      </div>
      {replication && (
        <LevelTable
          caption={`Replication on fresh seeds (${replication.run}, ${replication.episodes} episodes)`}
          levels={replication.levels}
        />
      )}
      {confirmation && <Secondary factor={factor} />}
      <p className="project-source">
        Run <code>{factor.run}</code> at commit <code>{factor.runCommit}</code>, {factor.episodes}{" "}
        episodes.{" "}
        {factor.uncommitted ? (
          <>Source: {factor.uncommitted}.</>
        ) : (
          <>
            Source: <code>results/{factor.run}/analysis.json</code>
            {replication && (
              <>
                , <code>results/{replication.run}/analysis.json</code>
              </>
            )}
            .
          </>
        )}
      </p>
    </>
  );
}

/** The camera in one paragraph: the confirmation run's primary test first, then the rest. */
function CameraSummary() {
  if (!camera1 || !camera2?.confirmation || !camera2.trend) return null;
  const stock1 = stockLevel(camera1.levels);
  const last1 = camera1.levels[camera1.levels.length - 1];
  const stock2 = stockLevel(camera2.levels);
  const positive = camera2.directionTrends?.find((d) => d.direction === "positive");
  const negative = camera2.directionTrends?.find((d) => d.direction === "negative");
  return (
    <p>
      <strong>
        A confirmation run, with its analysis fixed in advance,{" "}
        {camera2.confirmation.confirmed ? "confirmed" : "did not confirm"} that rotating the camera
        hurts the policy.
      </strong>{" "}
      Its primary test, a trend in success over the size of the rotation with both directions
      together, gave p = {pText(camera2.trend.p)}; the plan required p &lt; 0.05. That run checked
      an exploratory first run, in which success fell from {pct(stock1.rate)} with the stock camera
      {last1 && ` to ${pct(last1.rate)} at ${last1.label}`}; I chose that run&apos;s trend test
      after seeing its data.
      {positive && negative && (
        <>
          {" "}
          In that run&apos;s secondary, exploratory tests the direction mattered: turning the camera
          counter-clockwise seen from above, the way the first run turned it, lowered success (trend
          p = {pText(positive.p)}, {pText(positive.pHolm)} after Holm correction), and turning it
          clockwise did not (p = {pText(negative.p)}). The plan names a confound for comparing
          directions: at −30° a cabinet covers more of the table.
        </>
      )}{" "}
      Stock success also differed between the two runs: {pct(stock1.rate)} and {pct(stock2.rate)},
      on different seeds of the same layouts.
    </p>
  );
}

export default function Page() {
  return (
    <div className="project-page">
      <Section id="overview" title="Overview">
        <div className="project-prose">
          <p>
            vla-atlas asks where vision-language-action (VLA) models break: robot policies that take
            a camera image and a written instruction and output arm actions. I change one thing
            about a simulated scene at a time (the camera pose, the lighting, the color of the
            object, whether the instruction names the color), run the same policy on the same
            starting layouts at every level, and measure how often it succeeds. Every episode is
            recorded, and a three.js viewer in the repository replays them; the viewer is not
            hosted.
          </p>
          <p>
            The policy is SmolVLA, a small open VLA, in its fine-tune for LIBERO, a simulated
            robot-manipulation benchmark; that checkpoint counts 604.9M parameters. It runs in
            PyTorch on an Apple M4 MacBook Air with 16 GB. The task is {task}.
          </p>
          <CameraSummary />
          <p>
            Lighting, color and naming the color in the instruction show no effect that survives
            correction for multiple comparisons on 20 layouts.
          </p>
        </div>
        <p className="project-source">
          Sources: <SourceLink repo={REPO} commit={source.commit} file="README.md" />,{" "}
          <SourceLink repo={REPO} commit={source.commit} file="PLAN.md" />,{" "}
          <SourceLink repo={REPO} commit={source.commit} file="docs/findings.html" />; the
          confirmation run&apos;s analysis, fixed in advance, in {planLink}
          {camera2?.uncommitted && <>; its numbers: {camera2.uncommitted}</>}; the checkpoint&apos;s
          parameter count from{" "}
          <SourceLink repo={REPO} commit={FINETUNE_COMMIT} file="PLAN.md" line={[257, 258]}>
            PLAN.md:257-258
          </SourceLink>{" "}
          on the fine-tuning branch.
        </p>
      </Section>

      <Section id="atlas" title="The atlas, one factor at a time">
        <div className="project-prose">
          <p>
            In the table under the chart, &ldquo;Wilson 95%&rdquo; is the 95% confidence interval on
            each success rate, and &ldquo;p (Holm)&rdquo; gives the p-value against the stock scene,
            then the same p-value after Holm&apos;s correction for testing several levels at once.
          </p>
        </div>
        <div className="vla-chart-scope">
          <FactorChart factors={factors} />
        </div>
      </Section>

      <Section id="results" title="Results">
        <div className="project-prose">
          <p>
            Each level is compared with the stock scene on the same initial states and seeds. The
            intervals on success rates are Wilson 95% intervals. Differences against stock are in
            percentage points, with a 95% bootstrap interval over initial states; p-values come from
            a sign-flip permutation test over initial states and are Holm-adjusted within each
            run&apos;s table, shown in parentheses.
          </p>
        </div>

        <h3 className="project-subhead">Runs fixed in advance</h3>
        <ul className="vla-pending">
          {pending.map((item) => (
            <li key={item.id}>
              <span className={`vla-status${item.status === "done" ? " is-done" : ""}`}>
                {STATUS_LABEL[item.status]}
              </span>
              <h4>{item.title}</h4>
              <p>{item.description}</p>
            </li>
          ))}
        </ul>

        {factors.map((factor) => (
          <FactorResults key={factor.id} factor={factor} />
        ))}
      </Section>

      <Section id="how" title="How it works">
        <div className="project-decisions">
          <article>
            <h3>LIBERO on a Mac</h3>
            <p>
              The scenes are LIBERO&apos;s, simulated in MuJoCo through robosuite and run through
              lerobot 0.7.0. LIBERO officially supports only Linux; I run it on macOS, with the
              policy on Apple&apos;s Metal Performance Shaders (MPS) backend. Source:{" "}
              <code>README.md:21-26</code>.
            </p>
          </article>
          <article>
            <h3>A paired sweep</h3>
            <p>
              <code>scripts/run_sweep.py</code> runs every level from the same initial states and
              seeds, so each comparison with stock is paired. It records the actions, the outcome,
              the pose of every body at every step and the policy&apos;s camera, and it refuses to
              run on uncommitted outcome code, so every result names its commit. Source:{" "}
              <code>README.md:32-37, 580-583</code>.
            </p>
          </article>
          <article>
            <h3>Statistics that expect to be wrong</h3>
            <p>
              With 20 layouts, a few lucky starts can look like an effect. Differences are
              bootstrapped and permuted over initial states rather than episodes, and corrected with
              Holm across each table. When green looked worse in one run, I reran it on fresh seeds
              before believing it. When the camera looked harmful, I fixed the test in advance and
              ran fresh seeds with the camera turned both ways; that run did not confirm it. Source:{" "}
              <code>README.md:289-300, 356-374</code>, <code>PLAN.md:213-229</code>.
            </p>
          </article>
          <article>
            <h3>A viewer for every episode</h3>
            <p>
              A static three.js site shows the success rate per level, a grid of initial states
              against levels, and a 3D replay beside the policy&apos;s own video and actions on one
              timeline. A scene packer (meshoptimizer) shrinks a scene from 23.1 MB to 0.92 MB. It
              runs locally and is not hosted: the data it reads is exported into{" "}
              <code>viewer/public/data/</code>, which is not committed. Its recoloring of the bowl
              builds but was not checked in a browser with the data of <code>colour1-5x4</code>, the
              first, 20-episode color run. Source: <code>README.md:38-53, 271-274, 593</code>.
            </p>
          </article>
        </div>
      </Section>

      <Section id="limits" title="Limits">
        <ul className="project-limits">
          <li>
            <strong>The camera effect is not confirmed.</strong> The pre-registered test gave p ={" "}
            {camera2?.trend ? pText(camera2.trend.p) : "–"}. The first run&apos;s trend (p ={" "}
            {camera1?.trend ? pText(camera1.trend.p) : "–"}) used a test chosen after seeing the
            data, and the difference between directions comes from secondary tests, so both are
            exploratory.
          </li>
          <li>
            <strong>A confound at −30°.</strong> There the cabinet covers more of the table, so a
            difference between directions could come from what is in view rather than from the
            angle. Source: <code>PLAN.md:226-228</code>.
          </li>
          {camera2?.uncommitted && (
            <li>
              <strong>Not in the repository yet.</strong> The confirmation run&apos;s numbers come
              from the repository&apos;s <code>scripts/analyse.py</code> at{" "}
              <code>{camera2.runCommit}</code>, run on the run&apos;s recorded episodes. They are
              not committed to the repository yet, so this page names them instead of linking them.
            </li>
          )}
          <li>
            <strong>One axis.</strong> The camera now turns both ways around the table, but changes
            of its height or distance are untested. Source: <code>README.md:502-504</code>,{" "}
            <code>PLAN.md:215-216</code>.
          </li>
          <li>
            <strong>Small samples.</strong> 20 layouts with two or three seeds each give wide
            intervals, as the tables show; a real effect smaller than those intervals would go
            unseen. Stock success alone was{" "}
            {camera1 && camera2
              ? `${pct(stockLevel(camera1.levels).rate)} in one camera run and ${pct(stockLevel(camera2.levels).rate)} in the other`
              : "different between the camera runs"}
            , on different seeds.
          </li>
          <li>
            <strong>One policy, one task.</strong> Everything here is SmolVLA&apos;s LIBERO
            fine-tune on LIBERO-Spatial task 0; other policies and tasks may break differently.
          </li>
        </ul>
      </Section>
    </div>
  );
}
