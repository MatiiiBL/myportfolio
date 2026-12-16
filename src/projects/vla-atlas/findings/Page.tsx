import { Link } from "react-router-dom";
import { Figure } from "../../../components/Figure";
import { Section } from "../../../components/Section";
import { SourceLink } from "../../../components/SourceLink";
import { TableRegion } from "../../../components/TableRegion";
import "../../../components/ProjectPage.css";
import { projectPath } from "../../../pages/meta";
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
} from "../data";
import { RateChart, type RatePoint } from "./RateChart";
import {
  DECISION_TEXT,
  QUANTISATION,
  type ArmId,
  type Test,
  type TestResult,
} from "./quantisation";
import cameraStrip from "./media/camera1-5x20x2-levels.jpg";
import lightingStrip from "./media/lighting2-5x4x8-levels.jpg";
import "./findings.css";

// The vla-atlas findings page (docs/site.md, "Content rules"). The camera and lighting numbers
// are rendered from ../data/results.json, the same file as the deep dive (see ../data/SOURCE.md);
// the prose cites the repository's README.md, PLAN.md and the quantisation pre-registration at
// DOCS, the head of its default branch when this page was written. The quantisation follow-up is
// blinded until its single analysis runs, so it is described by its design only, and its results
// are slots in data/quantisation.json that read "pending" (./quantisation.ts refuses numbers
// while the study is blinded).

const REPO = "https://github.com/MatiiiBL/vla-atlas";
/** The repository's default branch on 2026-12-15: README.md, PLAN.md, the pre-registration. */
const DOCS = "0dcc53b9e8ee7d2b6402c80e76ce347e1db5b642";
const QR = "paper/quantization-robustness";

const factor = (id: string): Factor => {
  const f = RESULTS.factors.find((x) => x.id === id);
  if (!f) throw new Error(`vla-atlas findings: no factor ${id} in results.json`);
  return f;
};
const camera1 = factor("camera1");
const camera2 = factor("camera2");
const lighting = factor("lighting");
const color = factor("color");
const lighting4 = lighting.earlierRun;

/** A link to a file of the repository at DOCS, with an optional line or range. */
function Src({
  file,
  line,
  children,
}: {
  file: string;
  line?: number | [number, number];
  children?: string;
}) {
  const text =
    children ??
    (line ? `${file.split("/").pop()}:${Array.isArray(line) ? line.join("-") : line}` : file);
  return (
    <SourceLink repo={REPO} commit={DOCS} file={file} line={line}>
      {text}
    </SourceLink>
  );
}

/** "−30°" or "5°" to degrees; the first camera run turned the positive way only. */
const degrees = (label: string) => Number.parseFloat(label.replace("−", "-").replace("+", ""));
const angleText = (v: number) => (v === 0 ? "0°" : `${v > 0 ? "+" : "−"}${Math.abs(v)}°`);
/** "0.15x" to 0.15, and back as "0.15×". */
const scale = (label: string) => Number.parseFloat(label);
const scaleText = (v: number) => `${v}×`;

const points = (levels: Level[], x: (label: string) => number): RatePoint[] =>
  levels.map((level) => ({ x: x(level.label), level })).sort((a, b) => a.x - b.x);

const positive = camera2.directionTrends?.find((d) => d.direction === "positive");
const negative = camera2.directionTrends?.find((d) => d.direction === "negative");
// Their Holm values (pHolm) are computed in ../data.ts, as the plan corrects the two together
// (PLAN.md:225); analyse.py at DOCS does the same (scripts/analyse.py:129-131) and the README
// reports it (README.md:539-541).
const blinded = QUANTISATION.status === "blinded";

const stock1 = stockLevel(camera1.levels);
const stock2 = stockLevel(camera2.levels);
const last1 = camera1.levels[camera1.levels.length - 1];
const minHolm2 = Math.min(...camera2.levels.map((l) => l.pHolm ?? 1));
const mirror20 = camera2.mirror?.find((m) => m.b === "+20°");
const lightStock = stockLevel(lighting.levels);
const dim = lighting.levels.find((l) => l.label === "0.15x");
const bright = lighting.levels.find((l) => l.label === "1.6x");
const dim4 = lighting4?.levels?.find((l) => l.label === "0.15x");
const bright4 = lighting4?.levels?.find((l) => l.label === "1.6x");
const stock4 = lighting4?.levels ? stockLevel(lighting4.levels) : undefined;
const green = color.levels.find((l) => l.label === "green");
const greenFresh = color.replication?.levels.find((l) => l.label === "green");

function KeyFindings() {
  return (
    <ul className="project-limits">
      <li>
        <strong>The camera effect is not confirmed.</strong> A confirmation run with its test fixed
        in advance, turning the camera both ways on fresh seeds, gave p ={" "}
        {pText(camera2.trend?.p ?? 1)} for a trend over the size of the turn; the plan required p
        &lt; 0.05. In that run&apos;s secondary tests, turning the camera one way lowered success (p
        = {pText(positive?.p ?? 1)}, {pText(positive?.pHolm ?? 1)} after Holm correction) and
        turning it the other way did not (p = {pText(negative?.p ?? 1)}).
      </li>
      <li>
        <strong>Lighting shows no effect that survives correction.</strong> On 4 layouts, success
        fell steadily as the light got brighter. On 20 layouts that gradient was gone: dim light was
        level with stock, and bright light was {bright ? ptsText(bright.deltaPts ?? 0) : "–"}{" "}
        against stock, Holm-adjusted p = {bright?.pHolm === undefined ? "–" : pText(bright.pHolm)}.
      </li>
      <li>
        <strong>Seeds cannot stand in for layouts.</strong> Four layouts with eight seeds each gave
        a clean-looking lighting gradient that 20 layouts erased. A surprise can also be the luck of
        its seeds: the largest of eight color comparisons, a green bowl&apos;s{" "}
        {green ? ptsText(green.deltaPts ?? 0) : "–"}, shrank to{" "}
        {greenFresh ? ptsText(greenFresh.deltaPts ?? 0) : "–"} on fresh seeds of the same layouts.
        So the analysis treats layouts, not episodes, as the unit, and checks a surprising result on
        fresh seeds before believing it.
      </li>
      <li>
        <strong>Next: does quantising the policy make it more fragile?</strong> A pre-registered
        study runs int8 and int4 versions of the policy under the camera turn that lowered success
        (+20° and +30°, that direction only) and the two lighting levels 0.15× and 1.6×.{" "}
        {blinded ? (
          <>
            Its runs are blinded until about Dec 19, so this page gives its design and leaves its
            results as{" "}
            <a href="#quantisation-results" className="vla-inline-link">
              slots marked pending
            </a>
            .
          </>
        ) : (
          <>
            Its results are{" "}
            <a href="#quantisation-results" className="vla-inline-link">
              below the design
            </a>
            .
          </>
        )}
      </li>
    </ul>
  );
}

function CameraTests() {
  const caption = "The confirmation run's tests, as the plan fixed them";
  const row = (test: string, kind: string, result: string) => (
    <tr key={test}>
      <th scope="row">{test}</th>
      <td className="project-text">{kind}</td>
      <td className="project-text">{result}</td>
    </tr>
  );
  return (
    <TableRegion label={caption}>
      <table className="project-table">
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Test</th>
            <th scope="col" className="project-text">
              Role
            </th>
            <th scope="col" className="project-text">
              Result
            </th>
          </tr>
        </thead>
        <tbody>
          {camera2.trend &&
            row(
              "Trend over the size of the turn, both directions",
              "Primary: decides the confirmation",
              `p = ${pText(camera2.trend.p)}; ${camera2.trend.layoutsFalling} layouts fall, ${camera2.trend.layoutsRising} rise. Not confirmed.`,
            )}
          {positive &&
            row(
              "Trend, counter-clockwise only (+)",
              "Secondary",
              `p = ${pText(positive.p)}, Holm ${pText(positive?.pHolm ?? 1)}; ${positive.layoutsFalling} layouts fall, ${positive.layoutsRising} rise`,
            )}
          {negative &&
            row(
              "Trend, clockwise only (−)",
              "Secondary",
              `p = ${pText(negative.p)}, Holm ${pText(negative?.pHolm ?? 1)}; ${negative.layoutsFalling} layouts fall, ${negative.layoutsRising} rise`,
            )}
          {camera2.mirror?.map((m) =>
            row(
              `${m.b} against its mirror, ${m.a}`,
              "Secondary",
              `${ptsText(m.deltaPts)} (${deltaCiText(m.deltaCi)}), Holm ${pText(m.pHolm)}`,
            ),
          )}
          {row(
            "Each angle against stock",
            "Secondary",
            `No angle passes Holm correction (smallest Holm p = ${pText(minHolm2)})`,
          )}
        </tbody>
      </table>
    </TableRegion>
  );
}

const ARM_TEXT: Record<ArmId, string> = { ref: "unquantised", int8: "int8", int4: "int4" };
const PENDING = <span className="vla-pending-word">pending</span>;

function testLabel(t: Test) {
  return `${t.id}: ${ARM_TEXT[t.compared]} against ${ARM_TEXT[t.control]}, ${t.shift}`;
}

/**
 * A finished test's decision, with the flags the plan reports next to it (PREREG.md:260-272,
 * 290-296), and for a null result the plan's wording (PREREG.md:665-667): X is the magnitude of
 * the interval's lower end, when that end is an extra drop.
 */
function decisionText(t: Test, r: TestResult): string {
  const parts: string[] = [DECISION_TEXT[r.decision]];
  if (r.decision === "not significant" && r.deltaCi[0] < 0) {
    const than = t.control === "ref" ? "" : ` more than ${ARM_TEXT[t.control]}`;
    parts.push(
      `no evidence that ${ARM_TEXT[t.compared]} quantisation, as simulated here, increases the ` +
        `${t.shift} drop${than}; an extra drop larger than ${-r.deltaCi[0]} points is excluded ` +
        "at 95%",
    );
  }
  if (r.scaleNote)
    parts.push(
      "the arms also differ at the stock view, so the size in points depends on the scale",
    );
  if (r.floorStop)
    parts.push(
      "floor stop: the arm's stock success was at or below 34% after night 1, so its tests ran on the episodes that existed",
    );
  return parts.join("; ");
}

function QuantisationSlots() {
  const q = QUANTISATION;
  const testsCaption =
    "The main study's pre-registered tests (H1, H2): the extra drop under the shift";
  const ratesCaption = "Success by arm and level";
  return (
    <>
      <TableRegion label={testsCaption}>
        <table className="project-table vla-slots">
          <caption>{testsCaption}</caption>
          <thead>
            <tr>
              <th scope="col">Test</th>
              <th scope="col" className="project-text">
                Family
              </th>
              <th scope="col">Extra drop, Δ (95% CI)</th>
              <th scope="col">p (Holm)</th>
              <th scope="col" className="project-text">
                Decision
              </th>
            </tr>
          </thead>
          <tbody>
            {q.tests.map((t) => (
              <tr key={t.id}>
                <th scope="row">{testLabel(t)}</th>
                <td className="project-text">{t.family}</td>
                {t.result ? (
                  <>
                    <td>{`${ptsText(t.result.deltaPts)} (${deltaCiText(t.result.deltaCi)})`}</td>
                    <td>{`${pText(t.result.p)} (${pText(t.result.pHolm)})`}</td>
                    <td className="project-text">{decisionText(t, t.result)}</td>
                  </>
                ) : t.missing ? (
                  <td className="project-text" colSpan={3}>
                    {t.missing}
                  </td>
                ) : (
                  <>
                    <td>{PENDING}</td>
                    <td>{PENDING}</td>
                    <td className="project-text">{PENDING}</td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </TableRegion>
      <TableRegion label={ratesCaption}>
        <table className="project-table vla-slots">
          <caption>{ratesCaption}</caption>
          <thead>
            <tr>
              <th scope="col">Arm</th>
              {q.levels.map((l) => (
                <th key={l.id} scope="col">
                  {l.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {q.arms.map((arm) => (
              <tr key={arm.id}>
                <th scope="row">
                  {arm.label} (<code>{arm.quant}</code>)
                </th>
                {q.levels.map((l) => {
                  const slot = q.rates.find((x) => x.arm === arm.id && x.level === l.id);
                  const r = slot?.result;
                  return (
                    <td key={l.id}>
                      {r
                        ? `${pct(r.rate)} (${r.succeeded}/${r.n}; ${ciText(r.ci)})`
                        : (slot?.missing ?? PENDING)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </TableRegion>
    </>
  );
}

export default function Page() {
  const q = QUANTISATION;
  return (
    <div className="project-page">
      <Section id="question" title="The question">
        <div className="project-prose">
          <p>
            Vision-language-action (VLA) models are robot policies: they take a camera image and a
            written instruction and output arm actions. A policy that scores well on a benchmark has
            been tested on the scenes that benchmark ships. vla-atlas asks what happens when one
            thing about the scene changes and nothing else does, and how sure one can be that a drop
            in success is that change&apos;s doing rather than luck.
          </p>
          <p>
            This page collects the answers so far for two changes, the camera&apos;s position and
            the lighting, measured on one policy and one simulated task. The{" "}
            <Link to={projectPath("vla-atlas")}>deep dive</Link> has every factor&apos;s full
            tables, including the object&apos;s color and naming the color in the instruction, which
            show no effect that survives correction either.
          </p>
        </div>
        <KeyFindings />
        <p className="project-source">
          Sources: <Src file="README.md" line={[13, 19]} />,{" "}
          <Src file="README.md" line={[63, 70]} />, <Src file="PLAN.md" line={[214, 230]} />.
        </p>
      </Section>

      <Section id="setup" title="The setup">
        <TableRegion label="What every run here shares">
          <table className="project-table vla-setup">
            <caption>What every run here shares</caption>
            <tbody>
              <tr>
                <th scope="row">Policy</th>
                <td className="project-text">
                  SmolVLA, a small open VLA, in its fine-tune for LIBERO (
                  <code>HuggingFaceVLA/smolvla_libero</code>, about 605M parameters in this
                  checkpoint), with its own settings: it plans again at every step
                </td>
              </tr>
              <tr>
                <th scope="row">Simulator</th>
                <td className="project-text">
                  LIBERO, a simulated robot-manipulation benchmark, on the MuJoCo 3.8.1 physics
                  engine through robosuite 1.4.0, driven by lerobot 0.7.0
                </td>
              </tr>
              <tr>
                <th scope="row">Machine</th>
                <td className="project-text">
                  An Apple M4 MacBook Air with 16 GB; the policy runs in PyTorch on Apple&apos;s
                  Metal Performance Shaders (MPS) backend
                </td>
              </tr>
              <tr>
                <th scope="row">Task</th>
                <td className="project-text">
                  {RESULTS.task}. An episode succeeds when LIBERO&apos;s own goal check passes
                  within 280 steps, 14 s of simulated time
                </td>
              </tr>
              <tr>
                <th scope="row">Layouts</th>
                <td className="project-text">
                  LIBERO&apos;s stored starting layouts (initial states): 0–19 in the main runs,
                  with 2 or 3 seeds each at every level of a factor; 0–3 with 8 seeds in the
                  4-layout lighting run
                </td>
              </tr>
            </tbody>
          </table>
        </TableRegion>
        <p className="project-source">
          Sources: <Src file="README.md" line={[13, 16]} />,{" "}
          <Src file="README.md" line={[21, 37]} />, <Src file="README.md" line={[78, 85]} />,{" "}
          <Src file="README.md" line={[322, 323]} />.
        </p>
        <div className="project-decisions">
          <article>
            <h3>One factor at a time</h3>
            <p>
              Each run changes one thing about the scene and keeps the rest stock. The camera factor
              orbits the policy&apos;s third-person camera around the table, about the point it
              looks at, keeping its height, distance and tilt. The lighting factor scales every
              light in the scene by one number after reset. Neither touches the physics, so the same
              layouts can be replayed at every level. Sources:{" "}
              <Src file="README.md" line={[29, 33]} />, <Src file="README.md" line={[465, 472]} />.
            </p>
          </article>
          <article>
            <h3>A paired design</h3>
            <p>
              Every level of a factor runs the same pairs of layout and seed, so each level is
              compared with the stock scene pair by pair. The same seed gives the same rollout: 192
              of the 1,308 committed episodes repeat an earlier condition on purpose, and every one
              repeated exactly. Sources: <Src file="README.md" line={[34, 37]} />,{" "}
              <Src file="README.md" line={[78, 80]} />.
            </p>
          </article>
          <article>
            <h3>Layouts as the unit, and Holm correction</h3>
            <p>
              Seeds of one layout are not independent: some layouts almost always succeed and some
              never do. So differences get a 95% confidence interval (CI) from a bootstrap that
              resamples layouts, and a p-value from a sign-flip permutation test over layouts.
              Holm&apos;s method then adjusts the p-values of each table for testing several levels
              at once. Rates carry Wilson 95% intervals. Sources:{" "}
              <Src file="README.md" line={[38, 39]} />, <Src file="README.md" line={[293, 306]} />.
            </p>
          </article>
          <article>
            <h3>Tests fixed in advance</h3>
            <p>
              The camera confirmation run below had its analysis written down before it ran: the
              primary test, the rule that decides it, and the secondary tests. So does the
              quantisation follow-up. The earlier checks, lighting on 20 layouts and the green bowl
              on fresh seeds, had no analysis fixed in advance. Sources:{" "}
              <Src file="PLAN.md" line={[214, 230]} />,{" "}
              <Src file={`${QR}/PREREG.md`} line={[1, 17]} />.
            </p>
          </article>
        </div>
      </Section>

      <Section id="camera" title="Finding 1: the camera, and only one way" navLabel="The camera">
        <div className="project-prose">
          <p>
            <strong>A first run suggested that moving the camera hurts.</strong> It orbited the
            camera one way, counter-clockwise seen from above, by 0 to 30°, on 20 layouts × 2 seeds.
            Success fell from {pct(stock1.rate)} at stock to{" "}
            {last1 ? `${pct(last1.rate)} at ${last1.label}` : "–"}, and a trend test over layouts
            gave p = {pText(camera1.trend?.p ?? 1)}. I chose that test after seeing the data, and no
            single angle passed Holm correction (30°:{" "}
            {last1?.pHolm === undefined ? "–" : pText(last1.pHolm)}), so the run is exploratory.
          </p>
          <p>
            <strong>A confirmation run did not confirm it.</strong> It turned the camera both ways,
            −30° to +30°, on the same 20 layouts with fresh seeds, and its analysis was fixed in
            advance: a trend in success over the size of the turn, both directions together,
            counting as confirmed only if p &lt; 0.05 and falling. It gave p ={" "}
            {pText(camera2.trend?.p ?? 1)}.
          </p>
        </div>
        <RateChart
          title="Success by camera orbit, in both runs"
          subtitle={`${camera1.layouts} layouts × ${camera1.seeds} seeds · 40 episodes per point`}
          series={[
            {
              id: "camera2",
              label: "Confirmation run, fresh seeds",
              short: "confirmation",
              color: 1,
              points: points(camera2.levels, degrees),
            },
            {
              id: "camera1",
              label: "First run, one direction",
              short: "first run",
              color: 2,
              points: points(camera1.levels, degrees),
            },
          ]}
          x={{
            type: "linear",
            domain: [-30, 30],
            ticks: [-30, -20, -10, 0, 10, 20, 30],
            format: angleText,
            label: "camera orbit",
          }}
          caption={
            <>
              Each dot is the share of 40 episodes that succeeded at that angle; the bar through it
              is the Wilson 95% interval, and the hollow dot is the stock camera. Positive angles
              turn the camera counter-clockwise seen from above, the first run&apos;s direction. The
              two runs share layouts but not seeds, and their stock rates differ ({pct(stock1.rate)}{" "}
              and {pct(stock2.rate)}). Sources:{" "}
              <SourceLink
                repo={REPO}
                commit={RESULTS.source.commit}
                file={`results/${camera1.run}/analysis.json`}
              />
              ; the confirmation run&apos;s results are not committed to the repository yet, and its
              table is in <Src file="README.md" line={[526, 534]} />.
            </>
          }
        />
        <div className="project-prose">
          <p>
            <strong>In its secondary tests, the direction mattered.</strong> Turning the camera the
            first run&apos;s way lowered success again: p = {pText(positive?.p ?? 1)} for that
            direction&apos;s trend, {pText(positive?.pHolm ?? 1)} after Holm correction over the two
            directions, with{" "}
            {ptsText(camera2.levels.find((l) => l.label === "+20°")?.deltaPts ?? 0)} at +20°.
            Turning it the other way did not (p = {pText(negative?.p ?? 1)}), and if anything sat
            above stock.
            {mirror20 &&
              ` Against its mirror image: +20° against −20°, ${ptsText(mirror20.deltaPts)} (${deltaCiText(mirror20.deltaCi)}), Holm p = ${pText(mirror20.pHolm)}.`}
          </p>
          <p>
            So &ldquo;moving the camera hurts&rdquo; does not hold as a general statement. Orbiting
            in one direction hurts, on fresh seeds as well; orbiting the other way does not. Because
            that comes from secondary tests, it is a strong lead rather than a confirmed result.
            Moving the camera also changes what is in view. The one change named in advance, a
            cabinet that covers more of the table at −30°, is on the side that did not get worse, so
            it does not explain the drop; what changes in view on the other side has not been
            checked.
          </p>
        </div>
        <CameraTests />
        <p className="project-source">
          Sources: <Src file="README.md" line={[536, 555]} />, the plan in{" "}
          <Src file="PLAN.md" line={[214, 230]} />, the Holm step over the two directions in{" "}
          <Src file="scripts/analyse.py" line={[129, 131]} />; the numbers from run{" "}
          <code>{camera2.run}</code>, analysed by <code>scripts/analyse.py</code> at{" "}
          <code>{camera2.runCommit}</code>.
        </p>
        <Figure
          title="What the policy saw at each orbit"
          subtitle={`initial state 0 · run ${camera1.run}`}
          caption={
            <>
              The first frame of one episode per angle in the first run, with its outcome. LIBERO
              mirrors the policy&apos;s images left to right; the policy was trained on images
              stored the same way. Sources:{" "}
              <SourceLink repo={REPO} commit={DOCS} file={`results/${camera1.run}/levels.jpg`} />,{" "}
              <Src file="README.md" line={[571, 577]} />.
            </>
          }
        >
          <img
            className="vla-strip"
            src={cameraStrip}
            width={1024}
            height={222}
            loading="lazy"
            decoding="async"
            alt="Five views of the same table, the camera orbited by 0 (stock), 5, 10, 20 and 30 degrees: the bowls, plate, cookie box and cabinet shift across the image as the angle grows. Under each view its outcome: 0 degrees succeeded, 5 failed, 10 succeeded, 20 failed, 30 failed."
          />
        </Figure>
      </Section>

      <Section
        id="lighting"
        title="Finding 2: lighting, a gradient that was the layouts"
        navLabel="Lighting"
      >
        <div className="project-prose">
          <p>
            <strong>On 4 layouts, dimmer looked better.</strong> With 4 layouts × 8 seeds, success
            fell steadily as the light got brighter, from{" "}
            {dim4 ? `${pct(dim4.rate)} at 0.15×` : "–"} to{" "}
            {bright4 ? `${pct(bright4.rate)} at 1.6×` : "–"}
            {stock4 && ` (stock: ${pct(stock4.rate)})`}. But with 4 layouts the permutation test
            cannot go below p = 0.125, and the trend test gave{" "}
            {lighting4?.trend ? pText(lighting4.trend.p) : "–"}.
          </p>
          <p>
            <strong>On 20 layouts, the gradient was gone.</strong> With 20 layouts × 3 seeds, dim
            light (0.15×) was level with stock ({dim ? ptsText(dim.deltaPts ?? 0) : "–"}), and
            bright light (1.6×) was{" "}
            {bright
              ? `${ptsText(bright.deltaPts ?? 0)} (${bright.deltaCi ? deltaCiText(bright.deltaCi) : "–"})`
              : "–"}
            , p = {bright?.p === undefined ? "–" : pText(bright.p)} and{" "}
            {bright?.pHolm === undefined ? "–" : pText(bright.pHolm)} after Holm correction: not
            significant. The trend test over the three levels gave p ={" "}
            {lighting.trend ? pText(lighting.trend.p) : "–"}.
          </p>
          <p>
            The lesson is about the design, not about light. The four layouts of the 4-layout run
            are hard ones: stock succeeded {stock4 ? pct(stock4.rate) : "–"} there, against{" "}
            {pct(lightStock.rate)} over the 20. Eight seeds on them gave a clean-looking gradient
            that more layouts erased.
          </p>
        </div>
        <RateChart
          title="Success by lighting scale, on 4 layouts and on 20"
          subtitle="log scale · the same seeds at every level of a run"
          series={[
            {
              id: "lighting",
              label: `20 layouts × ${lighting.seeds} seeds`,
              short: "20 layouts",
              color: 1,
              points: points(lighting.levels, scale),
            },
            ...(lighting4?.levels
              ? [
                  {
                    id: "lighting4",
                    label: `${lighting4.layouts} layouts × ${lighting4.seeds} seeds`,
                    short: `${lighting4.layouts} layouts`,
                    color: 2 as const,
                    points: points(lighting4.levels, scale),
                  },
                ]
              : []),
          ]}
          x={{
            type: "log",
            domain: [0.15, 1.6],
            ticks: [0.15, 0.35, 0.6, 1, 1.6],
            format: scaleText,
            label: "light, × stock",
          }}
          caption={
            <>
              Each dot is the share of episodes that succeeded at that lighting scale (60 per level
              on 20 layouts, 32 on 4); the bar through it is the Wilson 95% interval, and the hollow
              dot is stock lighting. Sources:{" "}
              <SourceLink
                repo={REPO}
                commit={RESULTS.source.commit}
                file={`results/${lighting.run}/analysis.json`}
              />
              ,{" "}
              <SourceLink
                repo={REPO}
                commit={RESULTS.source.commit}
                file={`results/${lighting4?.run ?? "lighting2-5x4x8"}/analysis.json`}
              />
              .
            </>
          }
        />
        <p className="project-source">
          Sources: <Src file="README.md" line={[403, 414]} />,{" "}
          <Src file="README.md" line={[429, 454]} />.
        </p>
        <Figure
          title="What the policy saw at each lighting scale"
          subtitle={`initial state 0 · run ${lighting4?.run ?? "lighting2-5x4x8"}`}
          caption={
            <>
              The first frame of one episode per level of the 4-layout run, with its outcome.
              Source:{" "}
              <SourceLink
                repo={REPO}
                commit={DOCS}
                file={`results/${lighting4?.run ?? "lighting2-5x4x8"}/levels.jpg`}
              />
              .
            </>
          }
        >
          <img
            className="vla-strip"
            src={lightingStrip}
            width={1024}
            height={222}
            loading="lazy"
            decoding="async"
            alt="Five views of the same table under light scaled by 0.15, 0.35, 0.6, 1 (stock) and 1.6: from nearly black to washed out. Under each view its outcome: 0.15 succeeded, 0.35 succeeded, 0.6 succeeded, 1 succeeded, 1.6 failed."
          />
        </Figure>
      </Section>

      <Section
        id="quantisation"
        title="Next: does quantising the policy make it more fragile?"
        kicker={blinded ? "Design only · runs blinded" : "The design"}
        navLabel="Quantisation, the design"
      >
        <div className="project-prose">
          <p>
            Running a VLA on an FPGA (field-programmable gate array, a reconfigurable chip) or
            another edge device means running it in low-precision integer arithmetic. Quantisation,
            rounding a model&apos;s weights and inputs to fewer bits, is usually judged by accuracy
            on the data the model was trained on. This study asks whether it also makes the policy
            more fragile when the scene shifts, which that check would not show. Its plan was
            committed on 2026-12-07, before any episode of the study existed and without its author
            having seen any quantised result. Sources:{" "}
            <Src file={`${QR}/PREREG.md`} line={[1, 17]} />,{" "}
            <Src file={`${QR}/PREREG.md`} line={[30, 34]} />,{" "}
            <Src file={`${QR}/PREREG.md`} line={[98, 99]} />.
          </p>
        </div>
        <TableRegion label="The arms of the quantisation study">
          <table className="project-table">
            <caption>The arms, frozen in the plan</caption>
            <thead>
              <tr>
                <th scope="col">Arm</th>
                <th scope="col" className="project-text">
                  What it is
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">
                  Reference (<code>fp32</code>)
                </th>
                <td className="project-text">
                  The checkpoint exactly as lerobot loads it. The name is the arm&apos;s, not a data
                  type: most of the model is stored and run in bfloat16
                </td>
              </tr>
              <tr>
                <th scope="row">
                  int8 (<code>w8a8</code>)
                </th>
                <td className="project-text">
                  8-bit integer weights, one scale per output channel, and 8-bit integer inputs to
                  every quantised layer, scaled per token as they arrive
                </td>
              </tr>
              <tr>
                <th scope="row">
                  int4 (<code>w4g32a8</code>)
                </th>
                <td className="project-text">
                  4-bit integer weights, one scale per output channel for each group of 32 inputs,
                  and 8-bit inputs as above
                </td>
              </tr>
              <tr>
                <th scope="row">
                  Control (<code>fp32lin</code>)
                </th>
                <td className="project-text">
                  The quantised layers&apos; code path without any rounding; descriptive only
                </td>
              </tr>
            </tbody>
          </table>
        </TableRegion>
        <p className="project-source">
          Source: <Src file={`${QR}/PREREG.md`} line={[91, 112]} />. Every linear and convolutional
          layer of the vision encoder, connector, language model, action expert and heads is
          quantised, except the language model&apos;s output head; the rounding is simulated in
          floating point on MPS, not run as integer arithmetic on an FPGA (
          <Src file={`${QR}/PREREG.md`} line={[632, 641]} />
          ).
        </p>
        <div className="project-decisions">
          <article>
            <h3>The shifts and the measure</h3>
            <p>
              The camera shift is the orbit of +20° and +30° against 0°: the one direction whose
              drop recurred on fresh seeds. The negative direction is not run. The lighting shift is
              0.15× and 1.6× against stock. For each arm, its drop is its success at the shifted
              levels minus its success at stock, on the same blocks of layout and seed. The measure
              is the difference of drops, Δ = drop(compared arm) − drop(control arm), negative when
              the compared arm loses more; the control is the unquantised reference except in H2c,
              where it is int8. Sources: <Src file={`${QR}/PREREG.md`} line={[45, 52]} />,{" "}
              <Src file={`${QR}/PREREG.md`} line={[119, 122]} />.
            </p>
          </article>
          <article>
            <h3>The hypotheses</h3>
            <p>
              Primary: int8 (H1a) and int4 (H1b) each increase the drop under the camera shift,
              Holm-corrected over the two at α = 0.05. Secondary, Holm-corrected over three: the
              same for lighting (H2a, H2b), and int4 against int8 under the camera shift (H2c). A
              test supports its hypothesis only if its Holm-adjusted p is below 0.05, Δ is negative,
              and a logistic-regression estimate agrees in sign. Sources:{" "}
              <Src file={`${QR}/PREREG.md`} line={[54, 66]} />,{" "}
              <Src file={`${QR}/PREREG.md`} line={244} />,{" "}
              <Src file={`${QR}/PREREG.md`} line={[260, 272]} />,{" "}
              <Src file={`${QR}/PREREG.md`} line={[307, 309]} />.
            </p>
          </article>
          <article>
            <h3>Fresh blocks, paired across arms</h3>
            <p>
              Every arm runs every level on the same blocks of layout and seed: 40 layouts, three
              blocks per layout for the camera and one for lighting. Layouts 0–19, which suggested
              the camera hypothesis, come back only with seeds no earlier run used; layouts 20–39
              were never in an analysed sweep. The earlier runs are not reused as the reference,
              because their results chose the hypothesis. On layouts 20–39 the reference is the
              camera fine-tune&apos;s evaluation runs of the stock policy, recorded after the plan
              was committed, if a check reproduces their cells exactly. A fourth block per layout
              was not granted. Sources: <Src file={`${QR}/PREREG.md`} line={[134, 159]} />,{" "}
              <Src file={`${QR}/PREREG.md`} line={[196, 219]} />,{" "}
              <Src file={`${QR}/PREREG.md`} line={[654, 655]} />,{" "}
              <Src file={`${QR}/DEVIATIONS.md`} line={[526, 535]} />.
            </p>
          </article>
          <article>
            <h3>Power, and one look at the end</h3>
            <p>
              The plan&apos;s simulation gives the design about 60% power for an extra drop of 17
              points and about 87% for 22.5 points, at Holm&apos;s threshold; an extra drop below
              about 10 points is beyond it, so a null result would rule out only a large one. The
              analysis runs once, after the last night. Until then, by the plan, nobody computes Δ,
              compares arms under a shift or reads any arm&apos;s success at any level; the only
              looks allowed are episode counts, crashes, the reuse and determinism checks, and each
              quantised arm&apos;s stock success for a stopping rule. The schedule puts the end of
              the planned runs at about 01:15 on Sat Dec 19. Sources:{" "}
              <Src file={`${QR}/PREREG.md`} line={[414, 423]} />,{" "}
              <Src file={`${QR}/PREREG.md`} line={[550, 562]} />,{" "}
              <Src file={`${QR}/DEVIATIONS.md`} line={1286} />.
            </p>
          </article>
        </div>
        <div className="project-prose">
          <p>
            An extension adopted the same evening, before any study episode, adds three items, each
            in its own Holm family: failure categories (before or after the robot lifts the bowl),
            fixed-point and block-floating-point number formats as extra arms, and activation scales
            calibrated in advance, as a typical FPGA pipeline uses them. Whatever the outcome, the
            main study&apos;s tests (H1a to H2c) claim nothing about other tasks or models,
            quantisation schemes other than its two arms (the extension&apos;s arms have their own
            tests), integer execution on an FPGA, other camera moves or lighting levels, or a real
            robot. Sources: <Src file={`${QR}/PREREG_EXTENSION.md`} line={[27, 31]} />,{" "}
            <Src file={`${QR}/PREREG_EXTENSION.md`} line={[526, 530]} />,{" "}
            <Src file={`${QR}/PREREG.md`} line={[670, 679]} />.
          </p>
        </div>
      </Section>

      <Section
        id="quantisation-results"
        title={blinded ? `Quantisation results: coming ${q.expected}` : "Quantisation results"}
        navLabel="Quantisation results"
      >
        <div
          className="vla-placeholder"
          role="note"
          aria-label={blinded ? "Results not yet available" : "Results of the single analysis"}
        >
          <p className="vla-status">
            {blinded ? "Blinded" : "Final"} · {q.expected}
          </p>
          <p>
            {blinded ? (
              <>
                The runs are still going, and by the plan their outcomes are analysed only once,
                after the last night. This section holds the slots that analysis will fill: every
                cell reads <span className="vla-pending-word">pending</span> until then. If a test
                finds nothing, its row will say so with its interval: no evidence of an extra drop,
                and how large an extra drop the interval excludes at 95%. The extension&apos;s tests
                (families E1 to E3) are not in these slots.
              </>
            ) : (
              <>
                The single analysis has run; these are its numbers. The extension&apos;s tests
                (families E1 to E3) are reported apart from them.
              </>
            )}
          </p>
        </div>
        <QuantisationSlots />
        <p className="project-source">
          Design: <Src file={`${QR}/PREREG.md`} line={[229, 343]} />; how a null result is worded:{" "}
          <Src file={`${QR}/PREREG.md`} line={[657, 668]} />.{" "}
          {blinded ? "The numbers will come from" : "The numbers come from"} {q.source.results}.
        </p>
      </Section>

      <Section id="limits" title="Limits">
        <ul className="project-limits">
          <li>
            <strong>One policy, one task, one scene.</strong> Everything here is SmolVLA&apos;s
            LIBERO fine-tune on LIBERO-Spatial task 0. A task&apos;s stock rate can be far from its
            suite&apos;s average, and other policies and tasks may break differently. Source:{" "}
            <Src file="PLAN.md" line={[336, 338]} />.
          </li>
          <li>
            <strong>Simulation only.</strong> These are simulated episodes; nothing here says how a
            real robot behaves. Source: <Src file="PLAN.md" line={339} />.
          </li>
          <li>
            <strong>Small samples.</strong> 20 layouts with 2 or 3 seeds give wide intervals, as the
            charts show, so an effect smaller than them would go unseen. The permutation test over n
            layouts cannot go below 2/2<sup>n</sup>. Stock success alone was {pct(stock1.rate)} in
            one camera run and {pct(stock2.rate)} in the other. Source:{" "}
            <Src file="PLAN.md" line={[329, 335]} />.
          </li>
          <li>
            <strong>The camera result is a lead.</strong> The pre-registered test did not confirm a
            camera effect; the one-way drop comes from secondary tests, and the first run&apos;s
            trend from a test chosen after seeing the data.
          </li>
          <li>
            <strong>What is in view changes with the angle.</strong> The drop could come from what
            the camera sees rather than from the angle itself; what changes in view on the side that
            got worse has not been checked. Source: <Src file="README.md" line={[548, 553]} />.
          </li>
          <li>
            <strong>One kind of camera move, one kind of lighting change.</strong> The camera only
            orbits; its height and distance are untested. The lighting factor scales every light by
            one number. Sources: <Src file="README.md" line={[509, 511]} />,{" "}
            <Src file="README.md" line={[29, 31]} />.
          </li>
          <li>
            <strong>Smaller than the prior work.</strong> LIBERO-Plus and LIBERO-PRO study the same
            question at a much larger scale, with several models; this project does not out-measure
            them. What it adds is a paired design, every episode recorded for replay, and a setup
            that runs on a 16 GB laptop. Source: <Src file="README.md" line={[647, 654]} />.
          </li>
          <li>
            <strong>The quantisation study is simulated.</strong> The main study&apos;s two arms
            round in floating point with activation scales computed per token; the extension&apos;s
            fixed-point arm and its int8 arm with static scales use scales calibrated in advance.
            All of them are simulated, not run as integer arithmetic on an FPGA. Sources:{" "}
            <Src file={`${QR}/PREREG.md`} line={[632, 641]} />,{" "}
            <Src file={`${QR}/PREREG_EXTENSION.md`} line={[296, 300]} />,{" "}
            <Src file={`${QR}/PREREG_EXTENSION.md`} line={[423, 428]} />.
          </li>
        </ul>
      </Section>

      <Section id="links" title="Links">
        <ul className="project-limits vla-links">
          <li>
            <a href={REPO}>The vla-atlas repository ↗</a>: the code, the committed results and every
            run&apos;s analysis.
          </li>
          <li>
            <Src file="README.md">README.md</Src>: the results run by run, with their tables.
          </li>
          <li>
            <Src file="PLAN.md">PLAN.md</Src>: the choices with their evidence, the confirmation
            run&apos;s analysis fixed in advance, the risks.
          </li>
          <li>
            <Src file={`${QR}/PREREG.md`}>PREREG.md</Src>,{" "}
            <Src file={`${QR}/PREREG_EXTENSION.md`}>PREREG_EXTENSION.md</Src> and{" "}
            <Src file={`${QR}/DEVIATIONS.md`}>DEVIATIONS.md</Src>: the quantisation study&apos;s
            plan, its extension and every change to it since.
          </li>
          <li>
            <Src file="docs/findings.html">docs/findings.html</Src>: the repository&apos;s own
            one-page summary, which predates the camera confirmation run (GitHub shows its source).
          </li>
          <li>
            <Link to={projectPath("vla-atlas")}>The vla-atlas deep dive</Link> on this site: every
            factor&apos;s tables, color and wording included.
          </li>
        </ul>
      </Section>
    </div>
  );
}
