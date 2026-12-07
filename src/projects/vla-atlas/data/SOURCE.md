# Sources of the vla-atlas page data

Repository: https://github.com/MatiiiBL/vla-atlas (public; default branch
`MatiiiBL/scope-and-slice`). Commit `0cb46c6f681e8da84bf3398088ea730c81fc6371`.

## results.json

Copied from the fact sheet written against that commit. Each factor names the sweep run that
produced it and that run's own commit (the sweep runner refuses uncommitted outcome code, so
every result names its commit; README.md:580-583).

| Key                            | From                                                                                                                                                                                                                 |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `factors[camera]`              | `results/camera1-5x20x2/analysis.json`; README.md:468-506; docs/findings.html:53-61                                                                                                                                  |
| `factors[color]`               | `results/colour2-9x20x3/analysis.json`; README.md:309-325                                                                                                                                                            |
| `factors[color].replication`   | `results/colour3-green-3x20x3/analysis.json`; README.md:356-365                                                                                                                                                      |
| `factors[wording]`             | `results/colour2-9x20x3/analysis.json`; README.md:326-347                                                                                                                                                            |
| `factors[lighting]`            | `results/lighting3-3x20x3/analysis.json`; README.md:385-427, 495-496                                                                                                                                                 |
| `pending[camera-confirmation]` | PLAN.md:213-229 (run `camera2-7x20x2-fresh`, analysis fixed in advance, starts 2026-12-06 22:00)                                                                                                                     |
| `pending[camera-finetune]`     | Branch `MatiiiBL/camera-robust-finetune` at `f29cea0d6bf24d60c31e15158cdbd9d278158991`: README.md:607-613; PLAN.md:290 (training 2026-12-07 22:00, evaluation 2026-12-08 22:00), PLAN.md:297 (about 7.5 GB of 16 GB) |

`rate` and `ci` are Wilson 95% intervals as fractions. `deltaPts` and `deltaCi` are the paired
difference against the stock level in percentage points, with a 95% cluster-bootstrap interval
over initial states, rounded from `analysis.json` (so the pooled wording interval reads −1.7 to
+12.1 where the README rounds it to −2 to +12). `p` is a sign-flip permutation test over initial
states; `pHolm` is Holm-adjusted within the run's table. The level without `deltaPts` is the
stock level.

## Numbers in the page text

- SmolVLA "about 450M parameters as published": README.md:25-26 and PLAN.md:12-13 at
  `0cb46c6` ("about 450M parameters", SmolVLA's published size).
- The LIBERO checkpoint "counts 604.9M parameters": PLAN.md:258 on branch
  `MatiiiBL/camera-robust-finetune` at `f29cea0d6bf24d60c31e15158cdbd9d278158991`, in the
  fine-tuning settings for `HuggingFaceVLA/smolvla_libero` ("vision encoder and language model
  frozen: 97.5M of 604.9M parameters"). The same line is the source of the 97.5M trained
  parameters (action expert and state projection) in `pending[camera-finetune]`.
- The viewer "is not hosted": README.md:593 at `0cb46c6` (its data is exported into
  `viewer/public/data/`, not committed); the color run's replay is unchecked in a browser at
  README.md:271-274.

## Updating

Final numbers drop in by editing `results.json`: add a factor (or levels) and change or remove
the `pending` entry. `../data.ts` validates the file and `../data.test.ts` checks it.
