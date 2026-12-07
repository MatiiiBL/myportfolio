# Sources of the minillm page data

Repository: [github.com/MatiiiBL/LLM-inference-engine](https://github.com/MatiiiBL/LLM-inference-engine),
commit `bb175958c4718f47f9609d5fa4c933b3a26eb255` ("BF16 model, CLI --weights auto|bf16").
Model: [HuggingFaceTB/SmolLM2-135M](https://huggingface.co/HuggingFaceTB/SmolLM2-135M),
revision `93efa2f097d58c2a74874c7e644dbc9b0cee75a2` (Apache 2.0), the checkpoint minillm's
oracle downloads.

Numbers quoted on the page (weight sizes, KL budgets and measurements, measured errors against
PyTorch) are from the repository's `README.md`, `tests/common/tolerances.h` and
`tests/cli/test_cli.cpp` at that commit.

## attention.json, attention-reference.json

From the oracle data that minillm's `oracle/generate.py` writes (`oracle/data/` is gitignored
and reproducible with `oracle/generate.py`; the script is unchanged since `3cd1400`):
`attention/input_ids.npy` (the 13-token prompt "The capital of France is Paris, and the capital
of Italy is") and `attention/l{0,15}_{q,k}_rope.npy`, PyTorch's post-RoPE queries `[13, 9, 64]`
and keys `[13, 3, 64]` for layers 0 and 15. Token strings are from the checkpoint's `vocab.json`.

`attention.json` holds, for each layer, query head h and position t, the scores
`q[t, h] · k[s, h / 3] / sqrt(64)` for s = 0..t, computed in float64 and rounded to 4 decimals.
`attention-reference.json` holds numpy's softmax of the unrounded scores; `../model.test.ts`
checks the page's softmax against it.

## q8-blocks.json

Eight blocks of 32 real weights: the most typical block and the one with the largest outlier
(max |x| over median |x|) of four rows: row 0 of `model.layers.0.self_attn.q_proj.weight`,
`model.layers.0.self_attn.k_proj.weight` and `model.layers.15.mlp.down_proj.weight`, and the
embedding row of the token " Paris" (id 7042) in `model.embed_tokens.weight`. The rows were read
from the checkpoint's `model.safetensors` (bf16, converted to float32 exactly); the first 16
values of each row 0 match `oracle/data/weights/samples.json`. `reference` is what
`oracle/generate.py`'s `quantize_q8_0`, minillm's byte-exact reference for its C++ quantizer,
writes for each block: the f16 scale's bits and the 32 int8 values. `../q8_0.test.ts` checks the
page's quantizer against it.

## Speculative decoding, the paged KV cache and the 2026-12-06 paired run

These sections quote a second commit of the same repository:
[github.com/MatiiiBL/LLM-inference-engine](https://github.com/MatiiiBL/LLM-inference-engine),
commit `4097828b3a6f1533c4e8ab1658d47ef1d583d3e6` ("bench: paired second pass as primary
evidence on the 2026-12-06 results page"), the head of the public branch
`MatiiiBL/inference-perf-on-spec`. That branch is not merged into `main` yet; the commit is on
GitHub (checked with `git ls-remote origin` and the GitHub API on 2026-12-07), so the page links
it.

- How speculative decoding and the paged cache work: `README.md` ("Speculative decoding",
  "Paged KV cache"), `design/spec-decoding-and-paged-kv.md` (§2, §3, §4),
  `include/minillm/speculative.h`, `include/minillm/paged_kv_cache.h`.
- Exactness tests: chi-square in 9 configurations of 20,000–40,000 runs (README "Results",
  design "Summary"); greedy ids against plain greedy and torch for k ∈ {1, 2, 4, 8} (same);
  the logit difference of verification rows, up to 7.7e-5 (design §2.3); the draft-seed test,
  chi-square 293.6 against 491.8 (design §2.2).
- Acceptance rates (counts of accepted drafts, not timings): the Q8_0 draft 0.81–1.00, n-gram
  drafts on prose at temperature 0.8 0.03–0.20, from `bench/results/spec-paged-2026-12-06.md`
  ("Acceptance rate and speed against draft length k"). The page quotes none of that file's
  speculative speedups: they are the fastest of 3 rounds (greedy) or medians of 5 (sampled) on
  a loaded machine, with no confidence intervals, and the paired run did not re-measure them.
- Paged KV memory and fragmentation (block accounting, no timing):
  `bench/results/spec-paged-2026-12-06.md` ("Paged KV cache: memory", "Internal
  fragmentation"). The prefix-hit time to first token (219.8 ms cold, 27.3 ms with 128 of 144
  positions cached, per-round ratios 7.4x–8.5x over 7 rounds) is from the same file's "Paged KV
  cache: speed", one run on the loaded machine, and the page says so.

## perf-2026-12-06.json

The paired second pass of `bench/results/perf-2026-12-06.md` at that commit: 40 base/new pairs
per configuration, base `19c2c22` and new `b327e02`, on an Apple M4 under load. Each row's
numbers (`n`, `median`, `ciLo`, `ciHi`, `win`, `load`, `medAB`, `medBA`) are copied from
`bench/results/night-2026-12-06/rigor/summary.csv`, which `analyze_paired.py` in the same folder
writes from `paired.csv` (median paired ratio, bootstrap 95% CI of the median from 10,000
resamples, seed 12345). `table` holds the same row's three-decimal median and CI from
`summary.md`, the table the report prints, which the same script formats from the unrounded
values. The page shows `table`'s strings and draws from the CSV values; `../perf.test.ts` checks
that the two agree. (The CSV's 4-decimal values cannot always be rounded back to the report's:
`model_prefill_p2048_t4`'s lower bound is 1.0275 in the CSV, 1.027 in the report's table and
1.028 in its headline. The page follows the table.)

The page states as differences only rows whose CI excludes 1.0. The p128 control's CI includes
1.0, so it reads "no measurable difference". The attention decode row at ctx 4096 and 10 threads
is quoted as its CI range, as the report asks, because of its width and an order effect. The two
`cli_kvbf16_vs_f32_*` rows compare the bf16 KV cache against the f32 KV cache inside the new
build, not base against new, and are labelled so. The report's first pass (best of batches) is
superseded by the paired pass and not used.
