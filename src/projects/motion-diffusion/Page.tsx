import { Figure } from "../../components/Figure";
import { Section } from "../../components/Section";
import { SourceLink } from "../../components/SourceLink";
import { TableRegion } from "../../components/TableRegion";
import "../../components/ProjectPage.css";
import "./MotionStatus.css";
import { SOURCE, STATUS, formatDate } from "./status";

// The motion-diffusion page body, inside ProjectLayout (docs/site.md, "Project pages"). Every
// fact is from the repository's README at the commit in data/SOURCE.md. There are no results
// yet: the full training run is scheduled, so the status comes from data/status.json and the
// viewer has a placeholder of the size the embed will take.

const STATUS_LABEL = { done: "Done", pending: "Pending" } as const;

// Trials used per action, capped at 120 (README.md lines 32-40).
const TRIALS: [string, string][] = [
  ["walk", "120 of 417"],
  ["jump", "120 of 137"],
  ["run", "120 of 130"],
  ["dance", "79"],
  ["basketball", "34"],
  ["box", "18"],
  ["sit / stand", "12"],
];

export default function Page() {
  const viewerUrl = STATUS.viewer.url;
  return (
    <div className="project-page">
      <Section id="overview" title="Overview">
        <div className="project-prose">
          <p>
            motion-diffusion is a compact diffusion model I built that generates human motion from
            an action label: walk, jump, run, dance, basketball, box, or sit and stand. It follows
            the Motion Diffusion Model (MDM) of Tevet et al. (2023) at small scale: a 3.4M-parameter
            transformer denoiser, trained on the CMU Graphics Lab Motion Capture Database, that runs
            end to end on a MacBook with PyTorch on Apple&apos;s Metal Performance Shaders (MPS)
            backend.
          </p>
          <p>
            I chose the CMU data because it is free, needs no login and may be redistributed;
            HumanML3D and AMASS need accounts and licences. The pipeline is built and smoke-tested.
            The full training run has not happened yet, so this page has no results yet; it shows
            the plan and the status instead. Source:{" "}
            <SourceLink {...SOURCE} file="README.md" line={[12, 13]} />.
          </p>
        </div>
      </Section>

      <Section id="status" title="Status" kicker="In progress">
        <ul className="md-status" aria-label="Project status">
          {STATUS.status.map((item) => (
            <li key={item.id} className="md-status-item">
              <span className="md-badge" data-status={item.status}>
                {STATUS_LABEL[item.status]}
              </span>
              <h3>
                {item.title}
                {item.date && (
                  <>
                    {" "}
                    <span className="md-date">
                      (scheduled <time dateTime={item.date}>{formatDate(item.date)}</time>)
                    </span>
                  </>
                )}
              </h3>
              <p>{item.description}</p>
            </li>
          ))}
        </ul>
        <p className="project-source">
          Source: <SourceLink {...SOURCE} file="README.md" line={[86, 115]} />. The run time is the
          README&apos;s estimate, not a measurement.
        </p>
      </Section>

      <Section id="viewer" title="The viewer" kicker="Pending" navLabel="Viewer">
        <Figure
          title="Generated motion beside held-out capture"
          subtitle="three.js · static page"
          caption={
            <>
              The repository ships a static three.js viewer: generated skeletons in blue, held-out
              real capture in green and the root trajectory in pink. It will be embedded here once
              the training run has produced samples and the viewer is published. Source:{" "}
              <SourceLink {...SOURCE} file="README.md" line={[153, 156]} />.
            </>
          }
        >
          {viewerUrl ? (
            <iframe
              className="md-viewer-slot"
              src={viewerUrl}
              title="motion-diffusion viewer"
              loading="lazy"
            />
          ) : (
            <div className="md-viewer-slot" role="note">
              <div>
                <strong>Viewer coming after training</strong>
                Status: pending. The training run is scheduled for{" "}
                {formatDate(STATUS.status.find((s) => s.id === "training")?.date ?? "2026-12-09")}.
              </div>
            </div>
          )}
        </Figure>
        <p className="project-prose">
          I have not built a separate interactive explanation for this page: the repository&apos;s
          README gives the noise schedule&apos;s name and length but not its constants, so a model
          of it here would not be faithful. The viewer above will be the page&apos;s visualization.
        </p>
      </Section>

      <Section id="how" title="How it works">
        <div className="project-prose">
          <h3 className="project-subhead">Data</h3>
          <p>
            The repository indexes 2,435 CMU trial descriptions and maps them to the seven actions
            with keyword rules, keeping a trial only if exactly one action matches. It caps each
            action at 120 trials and samples the classes evenly in training. An ASF/AMC parser with
            forward kinematics gives 25 joints (fingers dropped), resampled to 20 frames per second
            and cut into 3-second windows of 60 frames with a 0.5-second stride. Each frame becomes
            a 75-dimensional root-relative feature vector, z-normalised, and training adds
            left/right mirrored copies.
          </p>
        </div>
        <TableRegion label="Trials used per action">
          <table className="project-table">
            <caption>Trials used per action (cap 120; total available where capped)</caption>
            <thead>
              <tr>
                <th scope="col">Action</th>
                <th scope="col">Trials</th>
              </tr>
            </thead>
            <tbody>
              {TRIALS.map(([action, n]) => (
                <tr key={action}>
                  <td className="project-text">{action}</td>
                  <td>{n}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableRegion>
        <p className="project-source">
          Source: <SourceLink {...SOURCE} file="README.md" line={[17, 43]} />.
        </p>
        <div className="project-decisions">
          <article>
            <h3>A small transformer that predicts the clean motion</h3>
            <p>
              The denoiser is a 4-layer pre-norm transformer (width 256, 4 heads) and one
              conditioning token. As in MDM it predicts the clean motion x₀ rather than the noise.
              The loss is the mean squared error plus a joint-velocity term and a foot-contact term.
            </p>
          </article>
          <article>
            <h3>Guidance from a dropped label</h3>
            <p>
              Training drops the action label 10% of the time, so one network learns both the
              conditional and the unconditional model. Sampling uses classifier-free guidance at
              scale 2.5 and 50 DDIM (denoising diffusion implicit model) steps over the 1000-step
              cosine noise schedule used in training.
            </p>
          </article>
          <article>
            <h3>Training that survives a night</h3>
            <p>
              AdamW at learning rate 2e-4 with 1k warm-up steps and a cosine decay, an exponential
              moving average of the weights at 0.999, batch 64, and resumable checkpoints, so the
              overnight run can stop at a fixed time and continue later.
            </p>
          </article>
        </div>
        <p className="project-source">
          Source: <SourceLink {...SOURCE} file="README.md" line={[47, 68]} />. Tests: 11 unit tests,{" "}
          <SourceLink {...SOURCE} file="tests/test_core.py" />.
        </p>
      </Section>

      <Section id="evaluation" title="How it will be measured">
        <div className="project-prose">
          <p>
            The split is by subject, with about 15% of subjects held out, so a test motion never
            comes from a performer seen in training. The metrics are an FID-style distance (Fréchet
            distance between feature distributions), diversity, foot skating, jitter and bone-length
            standard deviation. The FID here uses hand-crafted motion descriptors, so it cannot be
            compared with published FID numbers. Source:{" "}
            <SourceLink {...SOURCE} file="README.md" line={[72, 82]} />.
          </p>
        </div>
      </Section>

      <Section id="limits" title="Limits and what's next">
        <ul className="project-limits">
          <li>No results yet: the results table stays empty until the training run finishes.</li>
          <li>Conditioning is an action label only, not free text.</li>
          <li>The FID uses hand-crafted descriptors and is not comparable to published FIDs.</li>
          <li>
            Next steps in the README: CLIP text conditioning, 6D rotations, physics-based tracking
            in the style of PHC, and scene constraints (
            <SourceLink {...SOURCE} file="README.md" line={[176, 179]} />
            ).
          </li>
        </ul>
        <p className="project-source">
          Motion data obtained from mocap.cs.cmu.edu; the database was created with funding from NSF
          EIA-0196217.
        </p>
      </Section>
    </div>
  );
}
