import { Link } from "react-router-dom";
import { Figure } from "../../components/Figure";
import { Section } from "../../components/Section";
import { SourceLink } from "../../components/SourceLink";
import { TableRegion } from "../../components/TableRegion";
import { BarChart } from "../../components/charts";
import "../../components/ProjectPage.css";
import { projectPath } from "../../pages/meta";
import { DecodeStep } from "./DecodeStep";
import { ForwardPassDiagram } from "./ForwardPassDiagram";
import { PagedKvDiagram } from "./PagedKvDiagram";
import { PerfForest } from "./PerfForest";
import { Q8Explorer } from "./Q8Explorer";
import { SMOLLM2, kvBytesPerToken } from "./model";
import { claim, pairsWon, perfRow, range } from "./perf";
import results from "./data/results.json";

// The minillm page body, inside ProjectLayout (docs/site.md, "Project pages"). Every number is
// from the repository at the commit in data/SOURCE.md.
const SRC = {
  repo: "https://github.com/MatiiiBL/LLM-inference-engine",
  commit: "bb175958c4718f47f9609d5fa4c933b3a26eb255",
} as const;
// Speculative decoding, the paged KV cache and the 2026-12-06 paired run: the head of the public
// branch MatiiiBL/inference-perf-on-spec, not yet merged into main (data/SOURCE.md).
const BRANCH = { repo: SRC.repo, commit: "4097828b3a6f1533c4e8ab1658d47ef1d583d3e6" } as const;
const MIB = 1024 * 1024;

export default function Page() {
  const fullContext = (SMOLLM2.maxPositions * kvBytesPerToken(SMOLLM2)) / MIB;
  const c = (config: string) => claim(perfRow(config));
  return (
    <div className="project-page">
      <Section id="overview" title="Overview">
        <div className="project-prose">
          <p>
            I wrote minillm: an inference engine for Llama-architecture language models in C++20,
            with no dependencies beyond a test framework and a JSON parser. It loads SmolLM2-135M
            (30 layers, 576 wide, 9 query heads sharing 3 key-value heads) from its safetensors
            checkpoint, tokenizes the prompt, runs the forward pass over a preallocated KV cache and
            samples the continuation. Its 64-token greedy generations match PyTorch&apos;s token for
            token. Its Metal GPU backend is a separate project,{" "}
            <Link to={projectPath("minillm-metal")}>minillm-metal</Link>.
          </p>
          <p>
            An inference engine can be wrong and still write fluent text: pair the RoPE dimensions
            the wrong way, or assume the usual RoPE base instead of SmolLM2&apos;s 100,000, and the
            model just gets a little worse. So correctness comes first. Every kernel exists twice: a
            naive scalar reference checked against PyTorch, and an optimized version (NEON, threads,
            an online softmax) checked against the reference. Weights can be held as f32, bf16 or
            Q8_0, an 8-bit format with one f16 scale per 32 weights. Q8_0 takes 143 MB: 3.8× smaller
            than f32 (538 MB), and 1.9× smaller than the bf16 checkpoint (269 MB) that the engine
            loads by default.
          </p>
          <p>
            On top of that forward pass I added speculative decoding, with an exact rejection rule
            and two drafters, and a paged KV cache with copy-on-write forks and prefix caching, as
            vLLM has. Then I reworked the attention kernel and measured what changed with 40 paired
            trials per configuration. That work is on a public branch,{" "}
            <code>MatiiiBL/inference-perf-on-spec</code>, not yet merged into main; the sections on
            speculative decoding, the paged cache and speed quote it at commit <code>4097828</code>.
          </p>
        </div>
      </Section>

      <Section id="decode" title="One decoding step" kicker="Interactive" navLabel="Decoding">
        <Figure
          title="The KV cache and the attention of one token"
          subtitle="SmolLM2-135M · layers 0 and 15 · 9 query heads, 3 KV heads, head_dim 64"
          caption={
            <>
              Real values: PyTorch&apos;s queries and keys for layers 0 and 15 of a 13-token prompt,
              from minillm&apos;s attention oracle, turned into weights with a softmax over the
              cached positions. Row t of a causal forward pass is exactly what a decode step at
              position t computes, so stepping through the prompt shows the cache growing as it does
              during generation: the token&apos;s keys and values become a new column in every
              layer, and each of its 9 query heads attends over positions 0 to t. Heads 0–2, 3–5 and
              6–8 each read one shared KV head. In layer 15 every head puts 42% to 90% of its weight
              on the first token, averaged over positions 1 to 12; layer 0 spreads it out. minillm
              checks that a prefill followed by one decode step gives the same logits as a single
              prefill of the same tokens, within 5.5e-5. Source:{" "}
              <SourceLink {...SRC} file="oracle/generate.py" />.
            </>
          }
        >
          <DecodeStep />
        </Figure>
      </Section>

      <Section id="q8" title="Q8_0, one block at a time" kicker="Interactive" navLabel="Q8_0">
        <Figure
          title="A block of 32 real weights, quantized"
          subtitle="SmolLM2-135M checkpoint · d = f16(max |x| / 127) · q = round(x / d)"
          caption={
            <>
              Eight blocks of real weights from the checkpoint, quantized by a port of
              minillm&apos;s quantizer; a unit test checks that it writes the same bytes as the
              repository&apos;s reference implementation for every one of them. The top plot is the
              weights, the bottom one the error each keeps after rounding. Pick a weight and drag
              its slider to make it an outlier: the scale grows with it, and so does every other
              weight&apos;s error. Source: <SourceLink {...SRC} file="src/loader/quantize.cpp" />.
            </>
          }
        >
          <Q8Explorer />
        </Figure>
      </Section>

      <Section id="results" title="Results">
        <div className="project-prose">
          <p>
            The 64-token greedy generations for each of the oracle&apos;s three prompts match
            PyTorch&apos;s id for id, with f32 and with bf16 weights; with Q8_0 weights they match
            PyTorch running on the same rounded weights. Every hidden state and the final logits are
            compared with PyTorch&apos;s, layer by layer.
          </p>
        </div>

        <div className="project-grid">
          <BarChart
            title="Weight memory by format"
            subtitle="SmolLM2-135M · projections and embedding · norms stay f32"
            categories={results.weights.map((w) => w.format)}
            series={[{ id: "mb", label: "MB", values: results.weights.map((w) => w.mb) }]}
            value={{ type: "linear", label: "MB", format: (v) => `${v.toFixed(1)} MB` }}
            categoryLabel="Format"
            emphasis={["Q8_0"]}
            caption={
              <>
                The arithmetic is f32 in every format. The default picks bf16 for this checkpoint
                because it is stored in bf16, so the conversion is exact. Source:{" "}
                <SourceLink {...SRC} file="README.md" anchor="running" />.
              </>
            }
          />
          <BarChart
            title="What Q8_0 costs in quality"
            subtitle="mean KL(f32 engine ‖ Q8_0 engine) · teacher-forced"
            categories={results.kl.map((k) => `${k.set} (${k.positions.toLocaleString("en-US")})`)}
            series={[
              {
                id: "measured",
                label: "Measured",
                values: results.kl.map((k) => k.measured * 1e3),
              },
              {
                id: "budget",
                label: "Budget",
                values: results.kl.map((k) => k.budget * 1e3),
                color: "muted",
              },
            ]}
            value={{
              type: "linear",
              label: "10⁻³ nats per position",
              format: (v) => v.toFixed(2),
            }}
            categoryLabel="Evaluation set (positions)"
            caption={
              <>
                A test enforces the budget; the measured KL moves only when the format or the
                quantizer changes. A quantizer that truncates instead of rounding is 2.8 to 3.4
                times over it on every set. Source:{" "}
                <SourceLink {...SRC} file="tests/common/tolerances.h" />.
              </>
            }
          />
        </div>

        <h3>Measured error against PyTorch</h3>
        <div className="project-prose">
          <p>
            Floating-point addition is not associative, so a kernel that sums in a different order
            differs from PyTorch in the last bits. Each tolerance is set from a measurement taken
            with every tolerance at zero, and all of them live in one file.
          </p>
        </div>
        <TableRegion label="Measured error against PyTorch">
          <table className="project-table">
            <caption>Largest absolute error of each stage, and the bound its test enforces</caption>
            <thead>
              <tr>
                <th scope="col">Stage</th>
                <th scope="col" className="project-text">
                  Inputs
                </th>
                <th scope="col">Max abs error</th>
                <th scope="col">Bound</th>
              </tr>
            </thead>
            <tbody>
              {results.errors.map((e) => (
                <tr key={e.stage}>
                  <th scope="row">{e.stage}</th>
                  <td className="project-text">{e.shape}</td>
                  <td>
                    <strong>{e.maxAbs}</strong>
                  </td>
                  <td>{e.tolerance}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableRegion>
        <p className="project-source">
          The hidden-state error comes from the first token&apos;s row, where SmolLM2 parks
          attention-sink activations of up to about 2e4 and one float32 ulp is about 1e-3; the worst
          element of each prompt uses 12% to 34% of its bound. Token ids are compared exactly: one
          divergent token fails the test, whatever the logits say. Source:{" "}
          <SourceLink {...SRC} file="tests/common/tolerances.h" />.
        </p>
      </Section>

      <Section id="how-it-works" title="How it works">
        <div className="project-how">
          <Figure
            title="One forward pass"
            subtitle="prefill: n prompt tokens · decode: n = 1"
            caption={
              <>
                Prefill and decode are the same code path; only the number of rows differs. Source:{" "}
                <SourceLink {...SRC} file="src/model/model.cpp" />.
              </>
            }
          >
            <ForwardPassDiagram />
          </Figure>
          <div className="project-decisions">
            <article>
              <h3>Two implementations of every op</h3>
              <p>
                <code>src/ops_ref/</code> holds naive scalar loops: no SIMD, no threads, no
                fast-math. They are checked against PyTorch&apos;s intermediate values and never
                optimized, because every tolerance in the repository is measured against them. The
                engine calls <code>src/ops/</code>, and each kernel there is checked against the
                reference on random inputs and against PyTorch on real ones. The interfaces between
                the ten modules are nine frozen headers, so the slow and the fast version of an op
                have the same signature and share one test.
              </p>
            </article>
            <article>
              <h3>The cache is the attention kernel&apos;s input</h3>
              <p>
                The KV cache is allocated once, as [layer][position][kv_head][head_dim] floats, and
                never resized. The K and V projections write straight into their position and RoPE
                rotates the keys in place, so a layer&apos;s cached prefix is one contiguous [len,
                3, 64] block that attention reads without a copy. Causality is a loop bound; there
                is no mask. Attention runs an online softmax over blocks of 128 keys (the
                flash-attention recurrence) and handles the three query heads of a group together,
                so every K and V vector it loads serves three heads.
              </p>
            </article>
            <article>
              <h3>Q8_0 without giving up exactness</h3>
              <p>
                A Q8_0 weight stands for exactly the f32 matrix q × d, so the references apply
                unchanged. To decode one token, the kernel widens a block&apos;s 32 int8 values to
                float, takes their dot product with the input unscaled, and folds the scale in with
                one fused multiply-add: d · Σ x·q. For a long prompt, converting per row would cost
                more with every row, so a panel of weight rows is dequantized once into scratch
                memory and a register tile runs every input row against it. Both kernels compute
                each output the same way however the work is split, so results are bitwise identical
                at every thread count.
              </p>
            </article>
          </div>
        </div>
      </Section>

      <Section id="speculative" title="Speculative decoding" navLabel="Speculative">
        <div className="project-prose">
          <p>
            A cheap drafter guesses the next k tokens (<code>--num-draft</code>, 1 to 31, default
            4). The model then scores the last accepted token and all k guesses in one forward pass,
            which returns a row of logits for each. A rejection rule walks the guesses in order:
            guess d is kept with probability min(1, p(d) / q(d)), where p is the model&apos;s
            distribution and q the drafter&apos;s. At the first rejection the step draws a
            replacement from what is left, max(p − q, 0) renormalized; if every guess survives, the
            model&apos;s last row gives one more token. So a step emits 1 to k + 1 tokens for one
            pass over the weights. Rolling back rejected guesses is just a shorter cache length: the
            next pass overwrites their positions.
          </p>
        </div>
        <TableRegion label="The two drafters">
          <table className="project-table">
            <caption>The two drafters</caption>
            <thead>
              <tr>
                <th scope="col">Drafter</th>
                <th scope="col" className="project-text">
                  How it guesses
                </th>
                <th scope="col">Extra memory</th>
                <th scope="col">Draft passes per step</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">
                  <code>q8_0</code>
                </th>
                <td className="project-text">
                  A Q8_0 copy of the loaded model drafts each guess. It keeps its own KV cache and
                  rewinds it to the longest prefix it shares with the accepted text.
                </td>
                <td>143 MB</td>
                <td>k</td>
              </tr>
              <tr>
                <th scope="row">
                  <code>ngram</code>
                </th>
                <td className="project-text">
                  Prompt lookup: finds the latest earlier occurrence of the context&apos;s last 3
                  tokens (then 2, then 1) and proposes what followed it.
                </td>
                <td>none</td>
                <td>0</td>
              </tr>
            </tbody>
          </table>
        </TableRegion>
        <p className="project-source">
          Source: <SourceLink {...BRANCH} file="README.md" anchor="speculative-decoding" />,{" "}
          <SourceLink {...BRANCH} file="design/spec-decoding-and-paged-kv.md" line={[84, 280]} />.
        </p>

        <div className="project-prose">
          <h3 className="project-subhead">Exact by construction, and tested</h3>
          <p>
            Whatever the drafter proposes, sampled output has exactly the distribution plain
            sampling has: the rule emits each token with the model&apos;s own probability (Leviathan
            et al., 2023), so a bad drafter costs speed, never quality. Chi-square tests against the
            enumerated exact distribution pass in 9 drafter, filter and penalty configurations of
            20,000 to 40,000 runs each, at a false-failure probability of 1e-6. Greedy output
            matched plain greedy decoding, and PyTorch, on every oracle prompt for k ∈{" "}
            {"{1, 2, 4, 8}"} with both drafters. One caveat is measured rather than assumed: the
            verification pass sums in a different order than a one-token pass, so its logits differ
            by up to 7.7e-5, and where the top two logits are within about 1e-4 it could pick the
            other token. No test or benchmark run has hit such a case.
          </p>
          <p>
            A review caught a subtler break. The draft model and the decoder seeded their random
            generators alike, so a guess and the uniform number that tests it came from the same
            draw, which breaks the independence the rule needs. The draft now seeds from
            splitmix64(seed), and the committed test passes with a chi-square of 293.6 against a
            critical value of 491.8.
          </p>

          <h3 className="project-subhead">Speed: not yet measured reliably</h3>
          <p>
            Acceptance is a count, not a timing, so the load on the machine does not change it. The
            Q8_0 copy&apos;s guesses were accepted 81% to 100% of the time over three prompts
            (prose, code and JSON), greedy or sampled, and k from 1 to 8; n-gram guesses on prose at
            temperature 0.8, only 3% to 20% of the time. Whether that becomes speed is not settled.
            The one committed sweep took the fastest of 3 rounds (greedy) or the median of 5
            (sampled) on a loaded machine, with no confidence intervals, and its own notes call
            differences under about 10% noise; the paired run further down did not re-measure it.
            There are also structural reasons to expect small gains here: the draft is the model
            itself, quantized, rather than a smaller model, and a pass over k + 1 tokens does k + 1
            times the multiply-adds (about 0.13 billion per token), so on this CPU verifying k
            guesses costs more than one decode pass.
          </p>
        </div>
        <p className="project-source">
          Source:{" "}
          <SourceLink {...BRANCH} file="design/spec-decoding-and-paged-kv.md" line={[26, 48]} />{" "}
          (summary),{" "}
          <SourceLink {...BRANCH} file="design/spec-decoding-and-paged-kv.md" line={[217, 250]} />{" "}
          (the logit difference),{" "}
          <SourceLink {...BRANCH} file="bench/results/spec-paged-2026-12-06.md" line={[20, 48]} />{" "}
          (method and noise),{" "}
          <SourceLink {...BRANCH} file="bench/results/spec-paged-2026-12-06.md" line={[112, 187]} />{" "}
          (acceptance).
        </p>
      </Section>

      <Section id="paged-kv" title="Paged KV cache" navLabel="Paged KV">
        <div className="project-prose">
          <p>
            The paged cache stores keys and values in fixed-size blocks drawn from one preallocated
            pool, as vLLM does. The block size is a parameter; the README&apos;s example, and this
            page, use 16 positions. Each sequence has a block table: position p lives in block
            table[p / 16], slot p % 16, and one block id covers all 30 layers. A sequence holds
            ⌈length / 16⌉ blocks instead of a reservation for the longest sequence it might become.
            It is a library feature for now; the command-line tool keeps the contiguous cache.
          </p>
        </div>
        <div className="project-how">
          <Figure
            title="Block tables, a fork and copy-on-write"
            subtitle="block size 16 · A: 37 tokens · B = fork(A) + 5 tokens"
            caption={
              <>
                The worked example of the design write-up. The two shared blocks are highlighted;
                block 7 is the copy B made before its first write. Source:{" "}
                <SourceLink
                  {...BRANCH}
                  file="design/spec-decoding-and-paged-kv.md"
                  line={[348, 397]}
                />
                .
              </>
            }
          >
            <PagedKvDiagram />
          </Figure>
          <div className="project-decisions">
            <article>
              <h3>Shared by reference count</h3>
              <p>
                A block&apos;s reference count is the number of block-table entries that name it,
                and the block is free at zero. <code>fork()</code> gives a new sequence its
                parent&apos;s blocks, each with one more reference, and copies nothing. A block is
                written only while its count is 1 and it is not in the prefix cache; otherwise the
                write first copies it to a fresh block. Appends only write at the end, so only a
                sequence&apos;s last, partly filled block ever needs that copy.
              </p>
            </article>
            <article>
              <h3>Prefix caching, matched token by token</h3>
              <p>
                When a pass commits, each full block is indexed under a hash of its parent
                block&apos;s key and its own tokens. A new request walks its prompt a block at a
                time and takes every block that matches, so those positions are not computed again.
                The hash only finds candidates: the tokens and the parent are compared every time,
                so a collision costs a comparison, never a wrong match. The match stops at least one
                token short of the prompt, so the pass that produces the next token&apos;s logits
                always runs. Freed blocks keep their contents until reused, and the free list is
                first in, first out, so the blocks released longest ago are evicted first.
              </p>
            </article>
            <article>
              <h3>The same bits as the contiguous cache</h3>
              <p>
                Paged attention is the contiguous kernel with another source of keys: where
                consecutive table entries name consecutive pool blocks, the keys are read in place
                as one run. Every score is summed over the same keys in the same order, so a paged
                pass returns the contiguous cache&apos;s logits bit for bit, at any thread count,
                and the tests hold it to that.
              </p>
            </article>
          </div>
        </div>

        <TableRegion label="KV memory of the paged cache">
          <table className="project-table">
            <caption>KV memory by block accounting, SmolLM2-135M (45 KiB per position)</caption>
            <thead>
              <tr>
                <th scope="col" className="project-text">
                  Workload
                </th>
                <th scope="col">Paged, shared</th>
                <th scope="col">Contiguous, exact length</th>
                <th scope="col">Contiguous, 2,048 positions each</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row" className="project-text">
                  16 requests share a 512-token prompt; 32 more prompt tokens and 64 generated each
                </th>
                <td>
                  <strong>90.0 MiB</strong>
                </td>
                <td>427.5 MiB</td>
                <td>1,440.0 MiB</td>
              </tr>
              <tr>
                <th scope="row" className="project-text">
                  32 requests share a 300-token prompt; mixed lengths, 19,528 positions in all
                </th>
                <td>
                  <strong>476.0 MiB</strong>
                </td>
                <td>858.2 MiB</td>
                <td>2,880.0 MiB</td>
              </tr>
              <tr>
                <th scope="row" className="project-text">
                  8 samples fork one 256-token prompt; 128 generated each
                </th>
                <td>
                  <strong>56.2 MiB</strong>
                </td>
                <td>135.0 MiB</td>
                <td>720.0 MiB</td>
              </tr>
            </tbody>
          </table>
        </TableRegion>
        <p className="project-source">
          Block size 16; the first two rows share by prefix caching, the third by{" "}
          <code>fork()</code>. These are counts of allocated blocks, not timings, so the
          machine&apos;s load does not affect them. Without sharing, 32 sequences of 64 to 1,024
          tokens waste 1.46% of their slots at block size 16, against 46.45% for contiguous caches
          of 1,024 positions. Source:{" "}
          <SourceLink {...BRANCH} file="bench/results/spec-paged-2026-12-06.md" line={[283, 394]} />
          .
        </p>
        <div className="project-prose">
          <p>
            Speed is less settled. Decode on the paged cache showed no difference from the
            contiguous cache at a short context, and a small overhead at long contexts is not ruled
            out. A prefix-cache hit skips the cached positions&apos; work: in one run on the loaded
            machine, a 144-token request with 128 positions cached reached its first token in 27.3
            ms instead of 219.8 ms, with per-round ratios of 7.4× to 8.5× over 7 rounds. The paired
            run below measured paged decode, base against new, but not prefix hits.
          </p>
        </div>
        <p className="project-source">
          Source:{" "}
          <SourceLink {...BRANCH} file="bench/results/spec-paged-2026-12-06.md" line={[396, 424]} />
          .
        </p>
      </Section>

      <Section id="speed" title="Speed: what survived 40 paired trials" navLabel="Speed">
        <div className="project-prose">
          <p>
            After the two features I reworked the attention kernel. Adjacent prefill rows now walk
            the keys in pairs, sharing each K and V load. A row of 512 keys or more is split into
            pieces of 256 keys whose partial results are folded in a fixed order, and the pieces run
            on separate threads when a pass has fewer units of work than threads (split-K). The
            paged cache hands the kernel one run per stretch of consecutive pool blocks. The same
            build adds faster paths in the sampler and an opt-in bf16 KV cache.
          </p>
          <p>
            To see which of these changes are real on a laptop that other jobs were using, I ran
            each configuration as 40 pairs of trials, base build (<code>19c2c22</code>) against new
            build (<code>b327e02</code>), half of them base first and half new first, one benchmark
            at a time, on an Apple M4 (4 performance and 6 efficiency cores, 16 GB). A pair was
            retried when the 1-minute load average was over 8; accepted pairs still ran at loads up
            to 7.97, with medians of 3.7 to 5.7. A ratio below is the median of the 40 paired speed
            ratios, with a bootstrap 95% confidence interval of that median in brackets; only an
            interval that leaves out 1.0 counts as a difference. Pairing reduces the effect of the
            load; it does not remove it.
          </p>
        </div>
        <PerfForest />
        <ul className="project-limits">
          <li>
            <strong>Attention prefill at 2,048 tokens is faster:</strong> {c("op_prefill_t1")} on 1
            thread, {c("op_prefill_t10")} on 10.
          </li>
          <li>
            <strong>Attention decode on 10 threads is faster:</strong> {c("op_decode_c1024_t10")} at
            a 1,024-token context. At 4,096 the interval is wide and the result depended on which
            build ran first, so it is a range: {range(perfRow("op_decode_c4096_t10"))}.
          </li>
          <li>
            <strong>Attention decode on 1 thread is slightly faster:</strong>{" "}
            {c("op_decode_c1024_t1")} at 1,024, {c("op_decode_c4096_t1")} at 4,096. Split-K does not
            run on one thread, so this gain comes from other changes to the kernel.
          </li>
          <li>
            <strong>Whole-model prefill of a 2,048-token prompt is faster:</strong>{" "}
            {c("model_prefill_p2048_t1")} on 1 thread, {c("model_prefill_p2048_t4")} on 4.
          </li>
          <li>
            <strong>
              Whole-model decode after a 2,048-token prompt is faster on 4 threads and slower on 1:
            </strong>{" "}
            {c("model_decode_p2048_t4")} on 4, but {c("model_decode_p2048_t1")} on 1, where the new
            build won only {pairsWon(perfRow("model_decode_p2048_t1"))} of 40 pairs. The 1-thread
            loss is not explained yet: the attention op itself is faster on one thread, so the cause
            may lie elsewhere in the decode path.
          </li>
          <li>
            <strong>Paged decode is faster:</strong> {c("paged_bs16_p1024_t4")} at block size 16
            after a 1,024-token prompt on 4 threads; the new build won all{" "}
            {pairsWon(perfRow("paged_bs16_p1024_t4"))} pairs.
          </li>
          <li>
            <strong>The control shows no measurable difference:</strong> decode after a 128-token
            prompt on 4 threads, where split-K cannot engage, because it needs at least 512 keys.
          </li>
          <li>
            <strong>The bf16 KV cache against the f32 one, both in the new build:</strong> this is
            not base against new. Command-line decode after a 2,047-token prompt on 4 threads is{" "}
            {c("cli_kvbf16_vs_f32_wq8_0_t4_ctx2048")} faster with Q8_0 weights and{" "}
            {c("cli_kvbf16_vs_f32_wbf16_t4_ctx2048")} with bf16 weights.
          </li>
        </ul>
        <p className="project-source">
          Not re-measured in the paired run, so not shown: speculative decoding, Q8_0 weights base
          against new, and cold or prefix-hit paged prefill. A first pass the same night took the
          best of a few batches per build; the paired run supersedes it, and this page quotes none
          of it. Source:{" "}
          <SourceLink {...BRANCH} file="bench/results/perf-2026-12-06.md" line={[8, 86]} /> (results
          and method), <SourceLink {...BRANCH} file="bench/results/perf-2026-12-06.md" line={138} />{" "}
          (hardware), <SourceLink {...BRANCH} file="bench/results/night-2026-12-06/rigor" dir />.
        </p>
      </Section>

      <Section id="limits" title="Limits">
        <ul className="project-limits">
          <li>
            <strong>One sequence at a time.</strong> There is no batching. The paged cache, too,
            runs one sequence per pass, with no scheduler and no preemption, and speculative
            decoding runs on the model&apos;s own contiguous cache, not on the paged one.
          </li>
          <li>
            <strong>f32 compute throughout.</strong> bf16 and Q8_0 change how weights are stored,
            not the arithmetic. The KV cache is f32 by default:{" "}
            {Math.round(kvBytesPerToken(SMOLLM2) / 1024)} KiB per token, {Math.round(fullContext)}{" "}
            MiB for SmolLM2&apos;s full {SMOLLM2.maxPositions.toLocaleString("en-US")}-token
            context. The branch adds an opt-in bf16 KV cache that halves it, at a mean KL divergence
            of 1.0e-5 nats per position from f32 on arm64; the paged cache stays f32.
          </li>
          <li>
            <strong>A draft the same size as the model.</strong> SmolLM2-135M is the only checkpoint
            used so far, so the draft is a Q8_0 copy of the model itself, the worst case for
            speculative decoding. SmolLM2-135M drafting for SmolLM2-360M is the next experiment.
          </li>
          <li>
            <strong>Llama-family checkpoints only.</strong> The config loader rejects RoPE scaling,
            attention or MLP biases and activations other than SiLU instead of computing something
            else.
          </li>
          <li>
            <strong>Q8_0 is slow on x86.</strong> There the kernels run a portable path meant for
            correctness: in CI&apos;s x86-64 build, Q8_0 decode runs at about half the speed of f32,
            because SSE2 has no cheap int8-to-float conversion.
          </li>
          <li>
            <strong>Speed measured on one loaded laptop.</strong> The benchmark runs in CI on every
            push, but the only committed speed results are the 2026-12-06 runs on a shared M4. The
            1-thread decode slowdown above is unexplained, and speculative decoding&apos;s speed is
            not measured reliably yet. <Link to={projectPath("minillm-metal")}>minillm-metal</Link>,
            its GPU backend, measures this engine at the main-branch commit as its CPU baseline.
          </li>
        </ul>
        <p className="project-source">
          The README has no limitations section; these are from the engine&apos;s own headers and
          kernel notes, and the design write-up&apos;s limitations. Source:{" "}
          <SourceLink {...SRC} file="include/minillm/model.h" />,{" "}
          <SourceLink {...SRC} file="include/minillm/config.h" />,{" "}
          <SourceLink {...SRC} file="src/ops/q8_0.cpp" />,{" "}
          <SourceLink {...BRANCH} file="README.md" line={[165, 175]} />,{" "}
          <SourceLink {...BRANCH} file="design/spec-decoding-and-paged-kv.md" line={[1016, 1047]} />
          .
        </p>
      </Section>
    </div>
  );
}
