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
} from "./data";

// The vla-atlas page body, inside ProjectLayout (docs/site.md, "Project pages"). Every number is
// rendered from data/results.json (see data/SOURCE.md), so final results drop in by editing that
// file. Sources link to the public repository at the commit in data/SOURCE.md.

const { factors, pending, task, source } = RESULTS;
const REPO = "https://github.com/MatiiiBL/vla-atlas";
// Branch MatiiiBL/camera-robust-finetune, named in data/SOURCE.md: its PLAN.md:257-258 counts the
// checkpoint's parameters.
const FINETUNE_COMMIT = "f29cea0d6bf24d60c31e15158cdbd9d278158991";
const STATUS_LABEL = { pending: "Pending", scheduled: "Scheduled", done: "Done" } as const;
const camera = factors.find((f) => f.id === "camera");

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

function FactorResults({ factor }: { factor: Factor }) {
  const { trend, replication, pooledSaidVsUnsaid, earlierRun } = factor;
  return (
    <>
      <h3 className="project-subhead">{factor.name}</h3>
      <LevelTable
        caption={`${factor.name}: ${factor.layouts} layouts × ${factor.seeds} seeds`}
        levels={factor.levels}
      />
      <div className="project-prose">
        <p>{factor.verdict}</p>
        {trend && (
          <p>
            Trend test over layouts: p = {pText(trend.p)}
            {trend.layoutsFalling !== undefined &&
              `; ${trend.layoutsFalling} layouts fall, ${trend.layoutsRising ?? 0} rise and ${trend.layoutsFlat ?? 0} stay flat`}
            .
            {trend.posthoc &&
              " I chose this test after seeing the data, so it is exploratory until the confirmation run below."}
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
      <p className="project-source">
        Run <code>{factor.run}</code> at commit <code>{factor.runCommit}</code>, {factor.episodes}{" "}
        episodes. Source: <code>results/{factor.run}/analysis.json</code>
        {replication && (
          <>
            , <code>results/{replication.run}/analysis.json</code>
          </>
        )}
        .
      </p>
    </>
  );
}

export default function Page() {
  const cam = camera ? stockLevel(camera.levels) : undefined;
  const camLast = camera?.levels[camera.levels.length - 1];
  const confirmationPending = pending.some(
    (p) => p.id === "camera-confirmation" && p.status === "pending",
  );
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
            PyTorch on an Apple M4 MacBook Air with 16 GB. The task is {task}. So far, lighting,
            color and naming the color in the instruction show no effect that survives correction
            for multiple comparisons on 20 layouts.
            {camera && cam && camLast && (
              <>
                {" "}
                Rotating the camera does look harmful: success falls from {pct(cam.rate)} at{" "}
                {cam.label} to {pct(camLast.rate)} at {camLast.label}.
                {confirmationPending &&
                  " That result is exploratory and a confirmation run is pending."}
              </>
            )}
          </p>
        </div>
        <p className="project-source">
          Sources: <SourceLink repo={REPO} commit={source.commit} file="README.md" />,{" "}
          <SourceLink repo={REPO} commit={source.commit} file="PLAN.md" />,{" "}
          <SourceLink repo={REPO} commit={source.commit} file="docs/findings.html" />; the
          checkpoint&apos;s parameter count from{" "}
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

        <h3 className="project-subhead">Still running</h3>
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
              before believing it. Source: <code>README.md:289-300, 356-374</code>.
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
            <strong>The camera trend is exploratory.</strong> I added the trend test after seeing
            the data, and no single angle passes Holm correction on its own. The confirmation run,
            with its analysis fixed in advance in <code>PLAN.md</code>, is pending.
          </li>
          <li>
            <strong>One direction, one axis.</strong> The camera orbits in one direction only;
            height and distance are untested. Source: <code>README.md:489-506</code>.
          </li>
          <li>
            <strong>Small samples.</strong> 20 layouts with two or three seeds each give wide
            intervals, as the tables show; a real effect smaller than those intervals would go
            unseen.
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
