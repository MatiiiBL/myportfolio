# Sources of the vla-atlas page data

Repository: https://github.com/MatiiiBL/vla-atlas (public; default branch
`MatiiiBL/scope-and-slice`). Commit `0cb46c6f681e8da84bf3398088ea730c81fc6371`.

## results.json

Copied from the fact sheet written against that commit, except `factors[camera2]`, which
`scripts/vla-atlas-import.ts` writes from the camera confirmation run's `analysis.json` (below).
Each factor names the sweep run that produced it and that run's own commit (the sweep runner
refuses uncommitted outcome code, so every result names its commit; README.md:580-583).

| Key                            | From                                                                                                                                                                                                                                                                                  |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `factors[camera2]`             | **Not in the repository yet:** run `camera2-7x20x2-fresh`, analysis by `scripts/analyse.py` at `0cb46c6`, results not yet committed to the repository (see "The camera confirmation run" below). Analysis plan: PLAN.md:213-229                                                       |
| `factors[camera1]`             | `results/camera1-5x20x2/analysis.json`; README.md:468-506; docs/findings.html:53-61. Its verdict's last sentence ("The confirmation run on fresh seeds did not confirm it") refers to `factors[camera2]`                                                                              |
| `factors[color]`               | `results/colour2-9x20x3/analysis.json`; README.md:309-325                                                                                                                                                                                                                             |
| `factors[color].replication`   | `results/colour3-green-3x20x3/analysis.json`; README.md:356-365                                                                                                                                                                                                                       |
| `factors[wording]`             | `results/colour2-9x20x3/analysis.json`; README.md:326-347                                                                                                                                                                                                                             |
| `factors[lighting]`            | `results/lighting3-3x20x3/analysis.json`; README.md:385-427, 495-496                                                                                                                                                                                                                  |
| `pending[camera-confirmation]` | PLAN.md:213-229 (run `camera2-7x20x2-fresh`, analysis fixed in advance); its `done` status and description are written by `scripts/vla-atlas-import.ts`                                                                                                                               |
| `pending[camera-finetune]`     | Branch `MatiiiBL/camera-robust-finetune` at `f29cea0d6bf24d60c31e15158cdbd9d278158991`: README.md:607-613; PLAN.md:257-258 (97.5M of 604.9M parameters trained; see below); PLAN.md:290 (training 2026-12-07 22:00, evaluation 2026-12-08 22:00), PLAN.md:297 (about 7.5 GB of 16 GB) |

`rate` and `ci` are Wilson 95% intervals as fractions. `deltaPts` and `deltaCi` are the paired
difference against the stock level in percentage points, with a 95% cluster-bootstrap interval
over initial states, rounded from `analysis.json` (so the pooled wording interval reads −1.7 to
+12.1 where the README rounds it to −2 to +12). `p` is a sign-flip permutation test over initial
states; `pHolm` is Holm-adjusted within the run's table. The level without `deltaPts` is the
stock level.

## The camera confirmation run

`factors[camera2]` and the `done` status of `pending[camera-confirmation]` come from run
`camera2-7x20x2-fresh`, analysed by `scripts/analyse.py` at `0cb46c6`. **The results are not yet
committed to the repository**, so the page cites them in words ("run camera2-7x20x2-fresh,
analysis by scripts/analyse.py at 0cb46c6, results not yet committed to the repository": the
factor's `uncommitted` field) and links no results file for this run.

- The run: 280 of 280 episodes, levels −30° to +30° in steps of 10°, initial states 0–19, two
  seeds each from seed base 10000, finished 2026-12-07 at 11:02 (its `sweep.log`). It ran in two
  sessions, stopped at 199 of 280 by the 07:30 deadline and resumed at 08:18; `run.json` records
  commit `0cb46c6f681e8da84bf3398088ea730c81fc6371` with a clean tree for both. The run
  directory sits outside the repository (`~/vla-atlas-data/runs/camera2-7x20x2-fresh/`).
  `episodes.jsonl` sha1 `81a53857b048a30074dafe7082a89a2277fdf6f1`.
- The analysis: `scripts/analyse.py` at `0cb46c6`, run read-only on a copy of `episodes.jsonl`,
  wrote `analysis.json` with sha1 `b5565ec76eead2c826487a727156195721c83739`. A second run of the
  same script on another copy wrote the same file byte for byte.
- The import: `node scripts/vla-atlas-import.ts <analysis.json>`, then
  `npx prettier --write src/projects/vla-atlas/data/results.json`. It copies every number: rates
  (4 decimals), Wilson intervals and p-values (6 decimals, so whole percentages match
  analyse.py's tables: the stock interval's 0.374974 is 37%), differences against stock and
  between mirror angles (points, 0.1), the primary trend (`trend`, `preregistered: true`), each
  direction's trend (`directionTrends`) and the mirror table (`mirror`). Flat layouts are the
  initial states that neither fall nor rise. Angle labels use a true minus and a plus sign.
  `confirmation.confirmed` applies the rule fixed in PLAN.md:221-223: confirmed only if the
  primary trend has p < 0.05 and falls (a negative statistic).
- What the plan says and the page repeats: the primary test (PLAN.md:221-223); the secondary
  tests, Holm-corrected within each table (PLAN.md:224-225); positive angles are counter-clockwise
  seen from above, the direction of `camera1` (PLAN.md:215-216); the confound at −30°, where the
  cabinet covers more of the table, though not the bowls or the plate (PLAN.md:226-228).
- One gap between plan and output: analyse.py at `0cb46c6` writes no Holm value for the two
  direction trends (`trend_by_direction`), so the page gives their p-values as uncorrected.
- Stock success differs between the two camera runs: 28 of 40 in `camera1-5x20x2` (its
  `analysis.json`, README.md:475) and 21 of 40 here, on the same 20 initial states with different
  seeds (camera1 used the color run's seeds, README.md:470-471; this run seeds from 10000,
  PLAN.md:216-217).

## Numbers in the page text

- The LIBERO checkpoint "counts 604.9M parameters": PLAN.md:257-258 on branch
  `MatiiiBL/camera-robust-finetune` at `f29cea0d6bf24d60c31e15158cdbd9d278158991`, the
  fine-tuning settings: "from `HuggingFaceVLA/smolvla_libero` with its own settings (action
  expert and state projection train, vision encoder and language model frozen: 97.5M of 604.9M
  parameters)". The same lines are the source of the 97.5M trained parameters (action expert and
  state projection) in `pending[camera-finetune]`.
- Two older figures in the repository disagree with those lines, and the page does not use them.
  README.md:25-26 and PLAN.md:12-13 at `0cb46c6` (unchanged at `f29cea0`) give the same
  checkpoint as "about 450M parameters". README.md:611 and PLAN.md:352 at `f29cea0` describe the
  fine-tune as "action expert only, about 100M parameters" and "about 100M trainable
  parameters". The page follows the exact count and split in PLAN.md:257-258.
- The viewer "is not hosted": README.md:593 at `0cb46c6` (its data is exported into
  `viewer/public/data/`, not committed). Its bowl recoloring builds but was not checked in a
  browser with the data of `colour1-5x4`, the first, 20-episode color run (README.md:241-243,
  271-274); the README gives no browser check for the runs in `results.json`.

- "The camera now turns both ways ... changes of its height or distance are untested":
  README.md:502-504 at `0cb46c6` (height and distance untested; the first run turned one way)
  and PLAN.md:215-216 (the confirmation run turns both ways).

## Updating

Final numbers drop in by editing `results.json`: add a factor (or levels) and change or remove
the `pending` entry. `../data.ts` validates the file and `../data.test.ts` checks it, including
that the vla-atlas stats, summary and featured pitch in `src/content/projects.ts` quote the
camera2 numbers in this file. Once the repository commits
`results/camera2-7x20x2-fresh/analysis.json`, check its sha1 against the one above, move
`source.commit` to that commit after re-checking every line number the page cites, and remove
`uncommitted`: the page then links the file.
