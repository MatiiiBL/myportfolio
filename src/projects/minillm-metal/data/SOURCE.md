# Sources of the minillm-metal page data

Repository: [github.com/MatiiiBL/minillm-metal](https://github.com/MatiiiBL/minillm-metal),
commit `869e082` (`869e082cbbd649ca269a41ad60f75ba6e9ce85ad`, "Docs: a second independent audit
of the re-measured numbers"; the repository's next commit, `48b3cd6`, only adds the license).
Every measurement in it, except the two kinds below, is the release build of commit `bcf06ad`
(`bcf06ad6d4e29fe18d4615ddb4314d0874491fcb`), with minillm at `bb17595`
(`bb175958c4718f47f9609d5fa4c933b3a26eb255`, the commit the minillm page describes), on an Apple
M4 MacBook Air (Mac16,12, 10-core GPU, 4 performance and 6 efficiency cores, 16 GB, macOS
27.0.1). Each benchmark ran three times from a quiet machine at thermal state nominal, each
weight format in its own process; the merged rows are in `results/*.jsonl`, whose `META` lines
record the machine, both commits and the thermal state of every run. The exceptions, as the
README states them: the heat figures under "Measured cool" are single runs of the earlier
harness at commit `ced6f62`, some on a deliberately warm machine (`results/heat/`), and the
later short-prefill ratios are three hand-run `bcf06ad` processes (`results/short-prefill/`).

Numbers quoted in the page's prose (ceilings, shares of the roof, the decode-step breakdown, the
heat measurements, the kernel design) are from the repository's `README.md`,
`docs/roofline.md`, `docs/kernels.md`, `docs/benchmarks.md`, `docs/testing.md` and
`results/summary.md` at that commit.

## results.json

Copied by hand from two files at that commit, as they print the values:

| Key          | From                                                                                                                                                                           |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `headline`   | `README.md`, "Results": the nine-row table, with its † ‡ \* notes in the page's source line.                                                                                   |
| `prefill`    | `results/summary.md`, the BF16, Q8_0 and F32 prefill tables: CPU and GPU tok/s (median of the three runs' medians) and GPU / CPU (median of the runs' own ratios), n = 16–512. |
| `batched`    | `results/summary.md`, the BF16 decode table, context 128, B = 1–32.                                                                                                            |
| `decodeStep` | `results/summary.md`, "One decode step (context 128, batch 1), where the time goes", in ms per token.                                                                          |
| `ceilings`   | `results/summary.md`, "Measured ceilings", and `docs/roofline.md`, "The ceilings": the median and the range of the three run medians.                                          |

## roofline.json

Converted from `results/roofline.md` (written by the repository's `tools/roofline.py` from
`results/kernels.jsonl` and `results/ceilings.jsonl`) by parsing its table: one point per row
with FLOPs, 153 of its 177 rows. The 24 `embedding` rows do no arithmetic and are not plotted,
as in `tools/roofline.py`. Values are kept as the table prints them: FLOP/byte, µs, achieved
GFLOP/s, the row's roof in GFLOP/s, its share of the roof and each run's share (percent), the
spread of the run medians and its ‡ mark (`unstable`). `regime`, `op` and `shape` split the case
name; `family` classifies the row's kernels as `tools/roofline.py`'s `family()` does (`mma` if
any kernel is `matmul_mma*`, then `matvec`, `attention`, `other`). `ceilings` are the medians in
`results/summary.md`: DRAM read 114.43 GB/s, fp32 FMA 3,544.43 GFLOP/s and fp32 SIMD-group MMA
3,640.10 GFLOP/s. `../rooflineData.test.ts` checks every point against those ceilings.
