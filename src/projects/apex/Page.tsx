import { BarChart, LineChart } from "../../components/charts";
import { Figure } from "../../components/Figure";
import { Section } from "../../components/Section";
import { SourceLink } from "../../components/SourceLink";
import { TableRegion } from "../../components/TableRegion";
import { projectBySlug } from "../../content/projects";
import { ArchitectureDiagram } from "./ArchitectureDiagram";
import replay from "./data/replay.json";
import results from "./data/results.json";
import strategy from "./data/strategy.json";
import { ReplayViewer } from "./ReplayViewer";
import "../../components/ProjectPage.css";

const project = projectBySlug("apex");
if (!project?.repo) throw new Error("src/content/projects.ts has no public apex repository");
/** The repository at the commit the page's numbers come from (data/SOURCE.md)... */
const SOURCE = { repo: project.repo, commit: "2ef8c682f98b0a800d959c146f940d89d7917429" };
/** ...except the replay's: that run was recorded at an earlier commit (data/SOURCE.md). */
const REPLAY_SOURCE = { repo: project.repo, commit: "442528b6452fcca24b986a463a1169e893cb3ee9" };

const micro = (us: number) => (us >= 1000 ? `${us / 1000} ms` : `${us} µs`);
/** How many times faster than OSQP the MPC's QP solver is, warm-started, over the horizons. */
const speedups = results.mpcQp.map((q) => q.osqpUs / q.oursUs);
const mpcSpeedup = { min: Math.min(...speedups), max: Math.max(...speedups) };
/** A signed difference with a true minus sign, e.g. "−13.03 s" or "+16.61 s". */
const signed = (v: number, digits: number, unit: string) =>
  `${v < 0 ? "−" : "+"}${Math.abs(v).toFixed(digits)}${unit}`;

// The Apex page body, inside ProjectLayout (docs/site.md, "Project pages").
export default function Page() {
  const { summary } = replay;
  const [stack, oracle] = results.baseline;
  return (
    <div className="project-page">
      <Section id="overview" title="Overview">
        <div className="project-prose">
          <p>
            I wrote Apex from scratch in C++20: the software of an autonomous Formula Student
            Driverless race car, and the simulator it races in. Every run on this page happens in
            that simulator. The car is staged on a track it has no map of, marked only by blue cones
            on the left and yellow cones on the right. On lap 1 it finds the cones with a LiDAR and
            a camera, builds a map while localizing in it (EKF-SLAM: an extended Kalman filter over
            the car&apos;s pose and every cone), and drives a path planned through the cones it has
            seen so far. Back at the line it closes the map, computes a minimum-curvature raceline
            and races nine more laps with model predictive control (MPC).
          </p>
          <p>
            Each part is a known algorithm. The hard part is making them work together on noisy
            data, inside a real-time budget, and finding out where each one fails. Every algorithm
            is implemented in the repository, down to the Delaunay triangulation and both
            quadratic-programming (QP) solvers, and every fast path is checked against a slow,
            obviously correct one. On 11 fixed simulated tracks, three seeds each, every run
            starting with no map, the car finished all 33 ten-lap runs without knocking a cone. The
            same tracks were used during development, so this is not a held-out test.
          </p>
        </div>
      </Section>

      <Section
        id="replay"
        title="Lap 1 maps the track, then the car races it"
        kicker="Interactive"
        navLabel="Replay"
      >
        <div className="project-prose">
          <p>
            One run recorded in the simulator: the default car on the {summary.trackLength} m{" "}
            <code>{summary.track}</code> layout, seed {summary.seed}. During lap 1 the cones appear
            as the estimator adds them to its map, and the bold line ahead of the car is the path
            the planner finds through what is mapped so far, planned to come to rest before its end.
            At the line the map is frozen, the raceline is optimized, and laps 2 to 10 follow it,
            colored by speed.
          </p>
        </div>
        <Figure
          title={`Ten laps of the ${summary.track} layout`}
          subtitle="simulated · recorded with apex replay · pose every 0.1 s"
          caption={
            <>
              In this simulated run the car finished in {summary.totalTime} s with no penalty: lap 1
              in {summary.lap1} s, the best racing lap in {summary.bestLap} s, up to{" "}
              {summary.maxSpeed} m/s. It mapped {summary.landmarks} landmarks for {summary.cones}{" "}
              cones, with {(summary.mapRms * 100).toFixed(1)} cm RMS position error in this run.
              Faint dots are cones it has not mapped yet; the car never sees them. Play, scrub with
              the slider (its arrow keys move 1 s, Page Up and Page Down 10 s), or pick a lap.
              Recorded with <code>apex replay</code> and{" "}
              <SourceLink {...REPLAY_SOURCE} file="results/runs/configs/replay.json" /> at commit
              442528b, then downsampled for the page. That commit predates a change to the
              exploration planner that made lap 1 3.3 s faster on average, from 40.06 to 36.75 s
              over the evaluation&apos;s runs (
              <SourceLink {...SOURCE} file="docs/evaluation.md" line={[20, 23]} />
              ).
            </>
          }
        >
          <ReplayViewer />
        </Figure>
        <div className="project-prose">
          <p>
            <a href={`${import.meta.env.BASE_URL}demos/apex-replay/`}>Watch a 3D replay</a> of a
            simulated run in the repository&apos;s three.js viewer, with a chase or orbit camera and
            the car&apos;s cone map shown against the true cones.
          </p>
        </div>
      </Section>

      <Section id="results" title="Results">
        <div className="project-prose">
          <p>
            From the repository&apos;s evaluation: 11 fixed tracks (eight generated circuits and
            three reference layouts), three seeds each, every run starting with no map. Parameters
            were tuned on these or overlapping tracks, so they are not held out. Every baseline run
            is paired with the same car given perfect perception and state, the <em>oracle</em>,
            which separates what sensing costs from what planning and control cost. Everything runs
            in the simulator.
          </p>
        </div>

        <TableRegion label="Baseline results table">
          <table className="project-table">
            <caption>33 simulated ten-lap runs, the full stack against the oracle</caption>
            <thead>
              <tr>
                <td />
                <th scope="col">Completed</th>
                <th scope="col">Lap 1</th>
                <th scope="col">Racing lap</th>
                <th scope="col">Cones per run</th>
                <th scope="col">Map error</th>
                <th scope="col">Tracking</th>
              </tr>
            </thead>
            <tbody>
              {[stack, oracle].map(
                (row) =>
                  row && (
                    <tr key={row.variant}>
                      <th scope="row">{row.variant}</th>
                      <td>{row.completed}</td>
                      <td>{row.lap1.toFixed(2)} s</td>
                      <td>{row.racingLap.toFixed(2)} s</td>
                      <td>{row.conesPerRun}</td>
                      <td>{row.mapRmsCm.toFixed(1)} cm</td>
                      <td>{row.trackingRmsCm.toFixed(1)} cm</td>
                    </tr>
                  ),
              )}
            </tbody>
          </table>
        </TableRegion>
        <p className="project-source">
          Means over the runs; the racing lap is the mean of laps 2 to 10, map error is the RMS
          distance from each landmark to its cone after lap 1 (1.4 cm at the median run), tracking
          is the RMS lateral error from the raceline. Perfect perception and state make a racing lap
          0.04 s faster: the unrounded means are 23.826 and 23.783 s, so the rounded laps above are
          0.05 s apart. Source:{" "}
          <SourceLink
            {...SOURCE}
            file="results/runs/README.md"
            anchor="baseline-the-full-stack-against-the-oracles"
          />{" "}
          and <SourceLink {...SOURCE} file="results/runs/baseline/summary.json" />.
        </p>

        <BarChart
          title="Every module inside its real-time budget"
          subtitle="p99 per call · one core of an Apple M4 · log scale"
          categories={results.compute.map((c) => c.work)}
          categoryLabel="Work"
          series={[
            { id: "p99", label: "p99", values: results.compute.map((c) => c.p99Us) },
            {
              id: "budget",
              label: "Budget",
              values: results.compute.map((c) => c.budgetUs),
              color: "muted",
            },
          ]}
          value={{ type: "log", label: "time per call", format: micro, tickFormat: micro }}
          caption={
            <>
              Wall-clock time of the car&apos;s software while it drives three simulated laps on
              each reference layout, with nothing else running. The MPC is the tightest, at{" "}
              {results.compute[0]?.p99Us} µs against 2 ms; the whole closed loop, simulator
              included, runs 43.0 times faster than real time. Source:{" "}
              <SourceLink {...SOURCE} file="docs/evaluation.md" anchor="compute" />.
            </>
          }
        />

        <LineChart
          title="Map and localization error as sensor noise grows"
          subtitle="12 simulated runs per level · RMS, mean over runs"
          x={{ type: "linear", label: "sensor noise (× default)", ticks: [0, 0.5, 1, 2, 4] }}
          y={{ type: "linear", label: "error (cm)", format: (v) => `${v.toFixed(1)} cm` }}
          series={[
            {
              id: "map",
              label: "Map after lap 1",
              points: results.noise.map((n) => ({ x: n.scale, y: n.mapRmsCm })),
            },
            {
              id: "localization",
              label: "Localization while racing",
              points: results.noise.map((n) => ({
                x: n.scale,
                y: n.localizationRacingCm,
                note: `association recall ${(n.recall * 100).toFixed(1)}%`,
              })),
            },
          ]}
          endLabels
          caption={
            <>
              From noiseless sensors to twice the default noise, every run finishes with no penalty,
              with racing laps within 0.13% of the default&apos;s, and the errors grow roughly in
              proportion. At four times the noise every run still finishes, but 5 cones fall in
              three of the 12 runs, all in racing laps, and association recall falls to 80%. Source:{" "}
              <SourceLink
                {...SOURCE}
                file="results/runs/README.md"
                anchor="ablation-sensor-noise"
              />{" "}
              and <SourceLink {...SOURCE} file="docs/evaluation.md" anchor="ablations" />.
            </>
          }
        />

        <LineChart
          title="The MPC's QP solver against OSQP"
          subtitle="warm-started · p50 per QP · tolerance 1e-6 · mixed layout"
          x={{ type: "linear", label: "horizon (stages of 50 ms)", ticks: [20, 30, 40, 50, 60] }}
          y={{ type: "linear", label: "time per QP (µs)", format: (v) => `${v} µs` }}
          series={[
            {
              id: "ours",
              label: "Riccati interior point",
              points: results.mpcQp.map((q) => ({ x: q.horizon, y: q.oursUs })),
            },
            {
              id: "osqp",
              label: "OSQP",
              color: "muted",
              points: results.mpcQp.map((q) => ({ x: q.horizon, y: q.osqpUs })),
            },
          ]}
          endLabels
          caption={
            <>
              Both solve every QP of 1,000 MPC calls on the simulated mixed layout. The
              structure-exploiting solver is {mpcSpeedup.min.toFixed(1)} to{" "}
              {mpcSpeedup.max.toFixed(1)} times faster warm-started, and its cost grows linearly
              with the horizon. The raceline&apos;s dense QP solver beats OSQP too, to 1e-9 on 30
              raceline QPs: a median of {results.racelineQp.oursMs} ms against{" "}
              {results.racelineQp.osqpMs} ms. Source:{" "}
              <SourceLink {...SOURCE} file="results/control/qp_bench.md" />; for the raceline,{" "}
              <SourceLink {...SOURCE} file="docs/planning.md" line={[466, 471]} />.
            </>
          }
        />

        <TableRegion label="Controller comparison table">
          <table className="project-table">
            <caption>The path-tracking controller, 12 simulated runs each</caption>
            <thead>
              <tr>
                <td />
                <th scope="col">Completed</th>
                <th scope="col">Tracking, racing</th>
                <th scope="col">Cones per run</th>
                <th scope="col">Racing lap vs MPC</th>
              </tr>
            </thead>
            <tbody>
              {results.controllers.map((row) => (
                <tr key={row.controller}>
                  <th scope="row">{row.controller}</th>
                  <td>{row.completed}</td>
                  <td>{row.trackingRmsCm.toFixed(1)} cm</td>
                  <td>{row.conesPerRun}</td>
                  <td>{row.racingLapVsMpc || "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableRegion>
        <p className="project-source">
          Pure pursuit cuts corners: in the two runs traced, its cones fell with the car&apos;s
          center 0.78 to 1.07 m off the centerline. Source:{" "}
          <SourceLink {...SOURCE} file="docs/evaluation.md" anchor="tracking" />.
        </p>
      </Section>

      <Section
        id="strategy"
        title="Race strategy: a different pace for each lap"
        kicker="Simulated · uncalibrated models"
        navLabel="Strategy"
      >
        <div className="project-prose">
          <p>
            The stack drives every racing lap the same way. A race engineer would not, so I added an
            opt-in strategy layer. The simulator gains models of tire temperature and wear, of the
            battery&apos;s charge, and of the 80 kW limit the Formula Student rules set at the
            battery&apos;s outlet. The car&apos;s software keeps its own copy of those models and
            updates it from its own estimates, never from the simulator&apos;s truth.
          </p>
          <p>
            When the raceline is ready, a dynamic program over laps 2 to 10 chooses three targets
            for each lap: the grip factor (the share of the tires&apos; nominal grip the speed
            profile may plan for, 0.55 to 0.75), a power cap (40 to 80 kW), and how much of the
            braking the motors recover (none, half or all). It predicts each lap with a fast lap
            model, the raceline&apos;s speed profile with the tire and battery models integrated
            along it, and carries the tire temperature and the energy used from lap to lap.
            Trackdrive points depend only on time and penalties, so it minimizes the total time,
            under three limits: plan for at most 75% of the grip the tires really have at their
            temperature, keep the tires under 100 °C and the battery above 10% charge. The baseline
            is the constant pace: the one action, the same on every lap, that the same model finds
            best under the same limits. With the layer off, nothing changes and the
            repository&apos;s other results reproduce bit for bit.
          </p>
        </div>

        <TableRegion label="Race strategy results table">
          <table className="project-table">
            <caption>Total time for ten simulated laps, seed 1, one run per cell</caption>
            <thead>
              <tr>
                <th scope="col">Track</th>
                <th scope="col">No strategy</th>
                <th scope="col">Constant pace</th>
                <th scope="col">Plan</th>
                <th scope="col">Plan vs constant</th>
                <th scope="col">Plan vs no strategy</th>
              </tr>
            </thead>
            <tbody>
              {strategy.s1.map(({ track, noStrategy, constant, plan }) => (
                <tr key={track}>
                  <th scope="row">{track}</th>
                  <td>{noStrategy.totalS.toFixed(2)} s</td>
                  <td>{constant.totalS.toFixed(2)} s</td>
                  <td>{plan.totalS.toFixed(2)} s</td>
                  <td>
                    {signed(plan.totalS - constant.totalS, 2, " s")} (
                    {signed((100 * (plan.totalS - constant.totalS)) / constant.totalS, 1, "%")})
                  </td>
                  <td>{signed(plan.totalS - noStrategy.totalS, 2, " s")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableRegion>
        <p className="project-source">
          Every run finished with no cone hit, with the tire and battery models on in the simulator.
          The constant pace chose a grip factor of 0.55 on every track; every action in these runs
          used the full 80 kW and no recovery. Re-solving the plan at every lap from the car&apos;s
          own estimate gave the same result in every case. Source:{" "}
          <SourceLink {...SOURCE} file="results/strategy/README.md" />.
        </p>

        <div className="project-prose">
          <p>
            Under the same models and limits, the plan beats the constant pace by 3.2 to 4.9%. The
            reason is cold tires. After the exploration lap, driven at 12 m/s, the tires are at
            about 26 °C, far below the model&apos;s 65 °C optimum, so the grip limit holds the first
            racing laps to a grip factor of 0.55. As the tires warm, the plan steps up to 0.60 and
            then 0.65. The constant pace has to suit the coldest lap all race.
          </p>
          <p>
            Two results limit that claim. First, the car with no strategy layer is still the fastest
            on every track, 15.32 to 17.35 s ahead of the plan over ten laps. It keeps its grip
            factor of 0.70 and ignores the 75% limit: on 26 °C tires, 0.70 asks for 92% of the grip
            they have. It hit no cones in these runs, but one run per track cannot tell whether the
            limit is too cautious or the car was lucky; that needs a cone study over many seeds.
            Second, the tire and battery parameters are assumptions typical of the class, not fitted
            to any real car, tire or battery, and the calibration run has not been made. These runs
            test the method, not a car.
          </p>
        </div>

        <LineChart
          title="Lap times on the mixed layout, laps 2 to 10"
          subtitle="simulated · seed 1 · one run per car · uncalibrated tire and battery models"
          x={{ type: "linear", label: "lap", ticks: [2, 3, 4, 5, 6, 7, 8, 9, 10] }}
          y={{ type: "linear", label: "lap time (s)", format: (v) => `${v.toFixed(2)} s` }}
          series={[
            {
              id: "plan",
              label: "Plan",
              points: strategy.mixedLaps.plan.slice(1).map((y, i) => ({
                x: i + 2,
                y,
                note: `plan's grip factor ${strategy.mixedLaps.planGripFactors[i]?.toFixed(2)}`,
              })),
            },
            {
              id: "constant",
              label: "Constant pace",
              points: strategy.mixedLaps.constant.slice(1).map((y, i) => ({ x: i + 2, y })),
            },
            {
              id: "none",
              label: "No strategy",
              points: strategy.mixedLaps.noStrategy.slice(1).map((y, i) => ({ x: i + 2, y })),
            },
          ]}
          endLabels
          caption={
            <>
              Lap 1, the exploration lap, takes {strategy.mixedLaps.plan[0]?.toFixed(2)} s for all
              three cars. The constant pace holds a grip factor of 0.55 for nine laps. The plan
              steps to 0.60 on lap 4 and to 0.65 on lap 7, and each step takes more than a second
              off the lap. The car with no strategy races at 0.70 from lap 2. Source:{" "}
              <SourceLink {...SOURCE} file="results/strategy/runs" dir />, the three{" "}
              <code>s1_mixed</code> runs.
            </>
          }
        />

        <div className="project-prose">
          <p>
            The Driverless Cup scores no energy, so the repository also tries an assumed
            energy-limited variant: the same trackdrive on the mixed layout with a{" "}
            {strategy.s2.budgetWh} Wh budget, 80% of what the car with no strategy uses. Over three
            seeds the plan is 8.17 to 8.20 s faster than the constant pace for 32.2 Wh more. The
            budget never binds, though: with a 40 kW cap and full recovery on every lap, both use
            under 600 Wh of it, so the energy trade-off this variant was built to show does not
            appear yet. Source:{" "}
            <SourceLink {...SOURCE} file="docs/strategy.md" anchor="10-results-r1-r4" />.
          </p>
        </div>
      </Section>

      <Section id="how" title="How it works">
        <div className="project-how">
          <Figure
            title="Two programs in one loop"
            subtitle="lockstep · 1 ms physics · 20 ms control"
            caption={
              <>
                The runner steps the simulator and the car together and delivers the LiDAR and
                camera results after their processing latency. Source:{" "}
                <SourceLink {...SOURCE} file="docs/design.md" anchor="2-architecture" />.
              </>
            }
          >
            <ArchitectureDiagram />
          </Figure>
          <div className="project-decisions">
            <article>
              <h3>The car never links the simulator</h3>
              <p>
                Perception, estimation, planning and control link only the core library; CMake
                enforces it. Ground truth reaches the car only through <code>truth_id</code> fields
                used for scoring, and a test proves no decision reads them: relabeling every truth
                id gives bit-identical commands. Runs are deterministic, one seeded random stream
                per consumer and one thread per run, so any failure is reproduced with one line of
                JSON.
              </p>
            </article>
            <article>
              <h3>Every fast path has a slow oracle</h3>
              <p>
                The LiDAR ray caster casts 57,664 rays per scan and is bit-identical to a
                brute-force every-ray-every-cone reference, 42 times slower. Both QP solvers are
                checked against OSQP, the vehicle model against analytic cornering limits, the
                online SLAM map against batch least squares over the whole run, and the Delaunay
                triangulation against the empty-circumcircle property.
              </p>
            </article>
            <article>
              <h3>Grip is per axle, not per car</h3>
              <p>
                The first speed profile used one friction ellipse for the whole car, and the car
                slid wide at every corner entry. Under hard braking the load moves to the front
                while the brakes keep a 60/40 split: at 25 m/s on a straight the rear axle limits
                braking to 17.2 m/s² (grip factor 0.85), where the whole-car ellipse allowed 20.8
                m/s². The planner now checks each axle&apos;s ellipse, and the MPC bounds its
                acceleration by what each axle has left after the corner&apos;s lateral force.
              </p>
            </article>
          </div>
        </div>
      </Section>

      <Section id="limits" title="Limits">
        <ul className="project-limits">
          <li>
            <strong>The world is simulated, and simple.</strong> The ground is flat, LiDAR scans are
            instantaneous, knocked cones stay put, sensor noise is Gaussian, and outside the race
            strategy&apos;s runs the tires have no temperature or wear. The errors measured here are
            those of this world, not of a real track.
          </li>
          <li>
            <strong>The grip is assumed known.</strong> The planner races at 70% of the tires&apos;
            nominal grip and does not adapt. On a track with 30% less grip than nominal, 6 of 12
            runs fail (two leave the track, four stall) and the others knock 19 to 33 cones.
          </li>
          <li>
            <strong>The evaluation tracks are not held out.</strong> Each run starts with no map,
            but exploration weights, controller defaults and an estimation parameter were tuned on
            these or overlapping tracks. Results on fresh tracks may be worse.
          </li>
          <li>
            <strong>The oracle is not an optimum.</strong> It is the same planner and controller
            given perfect perception and state, and it still explores lap 1 without a map. The 0.04
            s gap measures what sensing and estimation cost, not the distance from the fastest
            possible lap.
          </li>
          <li>
            <strong>The race strategy is tested as a method, not on a car.</strong> Its tire and
            battery parameters are assumptions typical of the class, not fitted to real data, and
            the calibration run has not been made. Under its grip limit every strategy run is slower
            than the car with no strategy, which hit no cones in one run per track; whether the
            limit is too cautious needs a cone study over many seeds. The trackdrive runs use one
            seed on each of three layouts, and the energy-limited variant is assumed and its budget
            did not bind.
          </li>
          <li>
            <strong>33 baseline runs show typical behavior, not rare failures.</strong> About one
            MPC command in 100,000 reaches the QP solver&apos;s iteration limit and falls back to a
            safe command, so far without a penalty.
          </li>
          <li>
            <strong>The localization filter can be overconfident while racing:</strong> in the
            estimation bench its racing pose NEES (normalized estimation error squared) reaches 7.2
            with the real perception (one of five drives clearly above the ideal of 3) and 9.7 with
            synthetic observations, probably because the map&apos;s covariance after lap 1 inherits
            the odometry model&apos;s optimism.
          </li>
          <li>
            <strong>Compute times come from one machine</strong>, an Apple M4, measured with nothing
            else running.
          </li>
        </ul>
        <p className="project-source">
          Source: <SourceLink {...SOURCE} file="README.md" anchor="limitations" />; for the race
          strategy, <SourceLink {...SOURCE} file="docs/strategy.md" anchor="10-results-r1-r4" />;
          for the NEES with synthetic observations,{" "}
          <SourceLink {...SOURCE} file="docs/estimation.md" line={[393, 396]} />.
        </p>
      </Section>
    </div>
  );
}
