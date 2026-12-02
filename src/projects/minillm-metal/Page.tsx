import { Link } from "react-router-dom";
import { Figure } from "../../components/Figure";
import { Section } from "../../components/Section";
import { SourceLink } from "../../components/SourceLink";
import { TableRegion } from "../../components/TableRegion";
import { LineChart } from "../../components/charts";
import "../../components/ProjectPage.css";
import { projectPath } from "../../pages/meta";
import { GpuPassDiagram } from "./GpuPassDiagram";
import { Roofline } from "./Roofline";
import { SOURCE } from "./source";
import results from "./data/results.json";

// The minillm-metal page body, inside ProjectLayout (docs/site.md, "Project pages"). Every
// number is from the repository at the commit in data/SOURCE.md, measured on one Apple M4
// MacBook Air.

const ratio = (v: number) => `${v.toFixed(2)}×`;
const ms = (v: number) => v.toFixed(2);
const { prefill, batched } = results;

export default function Page() {
  return (
    <div className="project-page">
      <Section id="overview" title="Overview">
        <div className="project-prose">
          <p>
            minillm-metal is a Metal GPU backend I wrote for{" "}
            <Link to={projectPath("minillm")}>minillm</Link>, my C++20 inference engine. It runs
            SmolLM2-135M&apos;s whole forward pass on the GPU of an Apple silicon Mac: every kernel
            is written in Metal Shading Language (MSL), with F32, BF16 or Q8_0 weights and fp32
            arithmetic, as in minillm. It reuses minillm&apos;s loader, its scalar reference ops,
            its test harness and its tolerance file unchanged, and it runs minillm&apos;s CPU engine
            as the baseline, so the two engines compute the same thing from the same weights.
          </p>
          <p>
            The question is how close each kernel gets to what the hardware can do, so the
            repository first measures the M4&apos;s own ceilings (memory bandwidth and fp32
            throughput) and then places every kernel of the forward pass against them. On an M4
            MacBook Air the GPU runs a 512-token prefill 3.48 times faster than the CPU engine,
            whose prefill matmuls use all ten cores (BF16: 8,582 against 2,465 tokens/s), at 55% of
            the measured matrix-unit ceiling on GPU execution time. Decoding a single sequence is a
            tie in BF16, a loss in Q8_0 and a small win in F32: both engines stream the same weights
            from the same memory, and the GPU pays about half a millisecond per token for being a
            separate device.
          </p>
        </div>
      </Section>

      <Section id="roofline" title="The roofline" kicker="Interactive" navLabel="Roofline">
        <Roofline
          caption={
            <>
              Each point is one op call (one to three kernels) at a shape the forward pass uses, at
              its algorithmic intensity (the minimum bytes it must move, 2 FLOPs per multiply-add)
              and the GFLOP/s it reached over the median call with cold data, streamed from DRAM as
              each of the 30 layers reads it. The roof is the measured DRAM read bandwidth up to the
              ridge at 31.8 FLOP/byte, then the measured fp32 SIMD-group matrix-multiply (MMA)
              ceiling; kernels that do not use the matrix units are judged against the FMA ceiling,
              3% lower. The 24 embedding rows do no arithmetic and are left out. Where the three
              runs disagree by more than 1.15× (43 of the 153 points), the tooltip gives the range
              of their shares. Pick a regime to bring its kernels forward; the arrow keys step
              through them. Source: <SourceLink {...SOURCE} file="results/roofline.md" />.
            </>
          }
        />
        <div className="project-prose">
          <p>
            <strong>Decode is memory-bound.</strong> At one token a matvec does 2 FLOPs per weight:
            1 FLOP per byte in BF16, 0.5 in F32 and 1.9 in Q8_0, 17 to 64 times left of the ridge.
            The large matvecs stream at 82% to 94% of the DRAM roof in BF16. The small ones fall
            short by a fixed 2 to 3 µs per dispatch, and a decode step dispatches 274 kernels.
          </p>
          <p>
            <strong>Prefill is compute-bound.</strong> A 512-token prefill&apos;s matmuls run at 70
            to 293 FLOP/byte, and at 512 tokens the MMA matmuls and the MMA flash attention reach
            49% to 58% of the MMA roof in BF16. Dequantization is not the limit either: the two
            largest matmuls reach 2.01 to 2.09 TFLOP/s in all three formats, whose weights differ
            3.8 times in size. The rest is attributed, by elimination, to staging tiles through
            threadgroup memory between barriers; those parts were not timed separately.
          </p>
        </div>
        <TableRegion label="Measured ceilings">
          <table className="project-table">
            <caption>The M4&apos;s ceilings, measured on the same machine</caption>
            <thead>
              <tr>
                <th scope="col">Ceiling</th>
                <th scope="col">Median</th>
                <th scope="col">Three runs</th>
              </tr>
            </thead>
            <tbody>
              {results.ceilings.map((c) => (
                <tr key={c.ceiling}>
                  <th scope="row">{c.ceiling}</th>
                  <td>
                    <strong>{c.value}</strong>
                  </td>
                  <td>{c.runs}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableRegion>
        <p className="project-source">
          The CPU and the GPU read the same unified memory at almost the same rate, and the MMA
          ceiling is only 3% above the FMA one: what the matrix units buy is reuse of data in
          registers, not extra FLOPs. Source:{" "}
          <SourceLink {...SOURCE} file="docs/roofline.md" anchor="the-ceilings" />.
        </p>
      </Section>

      <Section id="results" title="Results">
        <div className="project-prose">
          <p>
            The whole model, minillm&apos;s CPU engine against the GPU backend, on an Apple M4
            MacBook Air (Mac16,12: 10-core GPU, 4 performance and 6 efficiency cores, 16 GB, macOS
            27.0.1). Each benchmark ran three times from a quiet machine at thermal state nominal,
            each weight format in its own process; only the heat figures under &ldquo;Measured
            cool&rdquo; come from elsewhere, as that section says. Tokens per second are medians;
            GPU / CPU is the median of the three runs&apos; own ratios.
          </p>
        </div>
        <TableRegion label="CPU engine against GPU backend">
          <table className="project-table">
            <caption>Tokens per second, minillm&apos;s CPU engine against the GPU backend</caption>
            <thead>
              <tr>
                <th scope="col">Workload</th>
                <th scope="col">CPU (minillm)</th>
                <th scope="col">GPU</th>
                <th scope="col">GPU / CPU</th>
                <th scope="col" className="project-text">
                  GPU against its roof
                </th>
              </tr>
            </thead>
            <tbody>
              {results.headline.map((r) => (
                <tr key={r.workload}>
                  <th scope="row">{r.workload}</th>
                  <td>{r.cpu}</td>
                  <td>{r.gpu}</td>
                  <td>
                    <strong>{r.ratio}</strong>
                  </td>
                  <td className="project-text">{r.roof}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableRegion>
        <p className="project-source">
          The CPU engine runs with minillm&apos;s defaults: calls of at least 2²⁰ multiply-adds
          (prefill&apos;s matmuls, its attention at 512 tokens, the LM head) on all 10 threads;
          every smaller call, and every call that gives no work size (norms, RoPE, elementwise ops),
          on at most its 4 performance-core threads. That puts all of decode but the LM head on 4
          (its own tuning found all-core decode slower). The roof is judged on GPU execution time
          for prefill and on wall clock for decode, host round trip included (in parentheses, on GPU
          execution time). * minillm has no batched API, so its batch-32 figure is 32 models stepped
          in turn, each reading the weights for itself; a batched CPU engine would gain from
          batching too. Source: <SourceLink {...SOURCE} file="README.md" anchor="results" />,{" "}
          <SourceLink {...SOURCE} file="results/summary.md" />.
        </p>

        <div className="project-grid">
          <LineChart
            title="Prefill: GPU over CPU by prompt length"
            subtitle="median of the three runs' ratios · log x"
            x={{ type: "log", label: "prompt tokens", ticks: prefill.tokens }}
            y={{ type: "linear", label: "GPU / CPU", domain: [0, 4], format: ratio }}
            series={prefill.formats.map((f) => ({
              id: f.format,
              label: f.format,
              points: prefill.tokens.map((n, i) => ({ x: n, y: f.ratio[i] ?? 0 })),
            }))}
            references={[{ value: 1, label: "even" }]}
            caption={
              <>
                From 128 tokens on the GPU is 2.78 to 3.88 times faster in every format: a 512-token
                pass runs at 0.50 to 0.57 TFLOP/s on the CPU engine and 1.95 to 2.06 on the GPU. At
                16 tokens the pass reads every weight for little work and the GPU&apos;s small
                matmuls leave it under-occupied. The 16- and 64-token GPU passes are bimodal, so
                their medians move between processes: three later processes measured Q8_0 at 16
                tokens at 1.34× to 1.41×, and two at 64 tokens at 2.2× and 3.0×. Read them as about
                even and about 2 to 3 times. Source:{" "}
                <SourceLink {...SOURCE} file="docs/roofline.md" anchor="prefill-is-compute-bound" />
                .
              </>
            }
          />
          <LineChart
            title="Decoding several sequences at once"
            subtitle="BF16 · context 128 · tokens/s over all sequences"
            x={{ type: "log", label: "sequences", ticks: batched.sequences }}
            y={{ type: "linear", label: "tokens/s" }}
            series={[
              {
                id: "gpu",
                label: "GPU backend",
                points: batched.sequences.map((b, i) => ({ x: b, y: batched.gpu[i] ?? 0 })),
              },
              {
                id: "cpu",
                label: "CPU engine, a model per sequence",
                color: "muted",
                points: batched.sequences.map((b, i) => ({ x: b, y: batched.cpu[i] ?? 0 })),
              },
            ]}
            caption={
              <>
                Each weight the GPU reads serves every sequence in the batch: 2,769 tokens/s at 32
                sequences, 11.3 times the CPU engine, which has no batched API and steps one model
                per sequence (one of the three 32-sequence runs ended at thermal state fair; their
                ratios are 11.17× to 11.32×). This is the backend against minillm as it is, not GPU
                hardware against CPU hardware. Up to 4 sequences a step holds 56% to 61% of the
                bandwidth roof; from 8 on, 34% to 39%, as the larger batches move to kernels that
                reach less of their roof: matvecs over 8 rows, then MMA tiles that are mostly empty
                or too few for the GPU&apos;s 10 cores. Occupancy may not be all of it: the same
                tiles in the LM head, with 1,536 threadgroups, reach only 60% of their roof. Source:{" "}
                <SourceLink {...SOURCE} file="docs/roofline.md" anchor="batched-decode" />.
              </>
            }
          />
        </div>

        <h3>One decode step: a tie in BF16, a loss in Q8_0</h3>
        <div className="project-prose">
          <p>
            Both engines stream the same weights from the same memory, whose measured read ceiling
            is 114.4 GB/s for the GPU and 115.9 GB/s for the CPU&apos;s ten cores, so in BF16 the
            hardware&apos;s roof is 2.41 ms a token for either. minillm, though, runs decode&apos;s
            per-layer matvecs on its 4 performance-core threads, measured at 73.4 GB/s; against the
            3.47 ms a step that allows (an estimate from that ceiling), it runs at 88%. The
            GPU&apos;s kernels do the work in 14% less time than the CPU&apos;s ops (3.38 against
            3.91 ms). Then the GPU pays for being a separate device: 0.16 ms of gaps inside the
            command buffer, and 0.40 ms on the host to record 274 dispatches, commit, wait and read
            the logits back. Net: 3.94 against 3.96 ms. Q8_0 weights are about half the bytes, so
            its roof is 1.31 ms and the same overhead is more than a third of it.
          </p>
        </div>
        <TableRegion label="One decode step">
          <table className="project-table">
            <caption>One decode step, context 128, batch 1: milliseconds per token</caption>
            <thead>
              <tr>
                <th scope="col">Weights</th>
                <th scope="col">Roof</th>
                <th scope="col">GPU kernels, summed</th>
                <th scope="col">GPU execution</th>
                <th scope="col">GPU wall</th>
                <th scope="col">CPU ops, summed</th>
                <th scope="col">CPU wall</th>
                <th scope="col">GPU / CPU</th>
              </tr>
            </thead>
            <tbody>
              {results.decodeStep.map((r) => (
                <tr key={r.format}>
                  <th scope="row">{r.format}</th>
                  <td>{ms(r.roof)}</td>
                  <td>{ms(r.gpuKernels)}</td>
                  <td>{ms(r.gpuExec)}</td>
                  <td>
                    <strong>{ms(r.gpuWall)}</strong>
                  </td>
                  <td>{ms(r.cpuOps)}</td>
                  <td>
                    <strong>{ms(r.cpuWall)}</strong>
                  </td>
                  <td>{r.ratio}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableRegion>
        <p className="project-source">
          Roof: the step&apos;s bytes at the GPU&apos;s measured read bandwidth. The sums rebuild
          the step from the per-kernel benchmark; execution is the command buffer&apos;s GPU time;
          wall is one over tokens per second, each step&apos;s argmax on the host included for both
          engines. F32 is the GPU&apos;s best case, because 538 MB of weights make the fixed costs a
          smaller share. Source:{" "}
          <SourceLink
            {...SOURCE}
            file="docs/roofline.md"
            anchor="one-decode-step-a-tie-in-bf16-a-loss-in-q8_0"
          />
          .
        </p>

        <h3>Measured cool</h3>
        <div className="project-prose">
          <p>
            The MacBook Air is fanless. A few minutes of sustained load slow minillm&apos;s CPU
            engine by up to about 50% (F32 prefill at 128 tokens: 1,109 tokens/s after BF16 and Q8_0
            had run, 2,258 alone), while the GPU loses 0% to 3% in prefill and batch-1 decode. These
            heat figures are single runs of the benchmark&apos;s earlier version (commit ced6f62),
            some on a deliberately warm machine. That version ran all three formats in one process,
            measured Q8_0 and F32 on a hot CPU and overstated their ratios (6.2× for F32 prefill).
            Every format now runs in its own process from a cool machine, so the results above are
            cool-machine numbers: under sustained load the GPU&apos;s lead is larger than they say,
            except in batched decode, where the GPU slowed about as much.
          </p>
        </div>
        <p className="project-source">
          Source: <SourceLink {...SOURCE} file="docs/benchmarks.md" />, the runs in{" "}
          <SourceLink {...SOURCE} file="results/heat" dir />.
        </p>
      </Section>

      <Section id="how-it-works" title="How it works">
        <div className="project-how">
          <Figure
            title="One forward pass on the GPU"
            subtitle="prefill: n prompt tokens · decode: n = 1 per sequence"
            caption={
              <>
                minillm&apos;s forward pass, with q, k and v stacked into one weight and the
                residual adds fused into the projections, recorded into one command buffer: 274
                dispatches for a decode step at context 128. Source:{" "}
                <SourceLink {...SOURCE} file="src/model/gpu_model.cpp" />.
              </>
            }
          >
            <GpuPassDiagram />
          </Figure>
          <div className="project-decisions">
            <article>
              <h3>minillm&apos;s tests, compiled in unchanged</h3>
              <p>
                The tests build minillm&apos;s frozen scalar reference, its test harness and its
                tolerance file from a minillm checkout, so there is no second copy of a tolerance
                that could drift. As in minillm, every op has a naive kernel that follows the
                reference&apos;s loops and an optimized one, and both run every check: against the
                reference on random inputs, against PyTorch&apos;s golden data, and the whole model
                layer by layer. Greedy generation matches PyTorch token for token (3 prompts, 64
                tokens) and minillm&apos;s CPU engine (9 prompts, 96 tokens, all three weight
                formats). The tests sweep the kernels&apos; launch settings, so a configuration a
                benchmark picks is one that has been tested, and under the sanitizer preset they run
                with Metal&apos;s shader validation, which bounds-checks device-memory accesses
                inside the kernels.
              </p>
            </article>
            <article>
              <h3>A matvec for decode, matrix units for prefill</h3>
              <p>
                At one token each weight is used once, so the decode kernel exists to keep the
                memory system busy: one SIMD-group per 4 output columns (rows of the weight), its 32
                lanes reading each weight row in contiguous chunks, a <code>simd_sum</code> per dot
                product, and no threadgroup memory or barriers. The residual adds and the SwiGLU
                gate are fused into its epilogues. Above 4 input rows (8 for a weight of at most 960
                rows) the launcher switches to a tiled matmul on the SIMD-group matrix units, whose
                8×8 fp32 fragments stay in registers for the whole reduction while BF16 and Q8_0
                weights are dequantized on their way into threadgroup memory. Prefill attention
                (from 24 tokens, or 16 over at most 256 keys) is flash attention on the same units:
                both products are MMAs, and the online softmax runs on the fragments in registers.
              </p>
            </article>
            <article>
              <h3>Measure the roof, then the kernels</h3>
              <p>
                The ceilings are measured on the machine, not read from a datasheet. The kernel
                benchmark times every op at the shapes the forward pass dispatches, each call
                reading a slot of its own: consecutive calls cycle through at least 192 MB, so every
                call streams from DRAM as each layer does. Every benchmark runs three times as
                separate processes, each started only on an idle GPU, a quiet CPU and a cool
                machine, and watched for contention while it runs. The roofline script refuses to
                write anything when a kernel lands more than 3% above its roof: that would mean the
                accounting is wrong, not that the kernel is good.
              </p>
            </article>
          </div>
        </div>
      </Section>

      <Section id="limits" title="Limits">
        <ul className="project-limits">
          <li>
            <strong>Decoding one sequence barely beats the CPU, or loses.</strong> A tie in BF16
            (1.01×; 0.97× at context 16), a loss in Q8_0 (0.89×; 0.76× at context 16), a small win
            in F32 (1.16×); longer contexts help the GPU (context 512: 1.08×, 1.04×, 1.22×). Fusing
            the one-row ops into their neighbors would save about 0.18 ms of kernel time a step, and
            keeping the argmax on the GPU with steps queued ahead most of the host&apos;s 0.40 ms.
            From the measured parts the repository estimates 1.15 to 1.18 times the CPU in BF16;
            none of it is built.
          </li>
          <li>
            <strong>Prefill stops at about 55% of the MMA ceiling.</strong> Double-buffered staging,
            loading the next tile while this one multiplies, and fewer barriers per step are two
            known ways to close the gap. Neither is done.
          </li>
          <li>
            <strong>Short prompts gain nothing.</strong> At 16 tokens the pass is memory-bound and
            its matmuls under-occupy the GPU: about even with the CPU, and the GPU&apos;s short
            passes vary from sample to sample.
          </li>
          <li>
            <strong>Batched decode under-occupies the GPU.</strong> From 16 sequences,{" "}
            <code>o_proj</code> and <code>down_proj</code> are a single row of 32×32 tiles: 18
            threadgroups for 10 GPU cores, at 18% to 20% of their roof in BF16. Splitting the
            reduction across threadgroups is neither built nor measured, and may not be enough: the
            same tiles with 1,536 threadgroups reach only 60% of their roof.
          </li>
          <li>
            <strong>One machine, fp32 arithmetic.</strong> Every number comes from one fanless M4
            MacBook Air, all but the heat figures measured cool. BF16 and Q8_0 are how weights are
            stored; the arithmetic is fp32, as in minillm.
          </li>
        </ul>
        <p className="project-source">
          Source: <SourceLink {...SOURCE} file="README.md" anchor="results" /> (&ldquo;Where the GPU
          does not win&rdquo;) and <SourceLink {...SOURCE} file="docs/roofline.md" />.
        </p>
      </Section>
    </div>
  );
}
