# Sources of the vla-atlas page data

Repository: `MatiiiBL/vla-atlas` on GitHub. **The repository is private for now**, so the page
cites file paths as plain text and has no links into it (a visitor would get a 404). Checkout
`~/orca/workspaces/vla-atlas/scope-and-slice`, commit
`0cb46c6f681e8da84bf3398088ea730c81fc6371`.

## results.json

Copied from the fact sheet written against that commit. Each factor names the sweep run that
produced it and that run's own commit (the sweep runner refuses uncommitted outcome code, so
every result names its commit; README.md:580-583).

| Key                            | From                                                                                                                                                   |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `factors[camera]`              | `results/camera1-5x20x2/analysis.json`; README.md:468-506; docs/findings.html:53-61                                                                    |
| `factors[colour]`              | `results/colour2-9x20x3/analysis.json`; README.md:309-325                                                                                              |
| `factors[colour].replication`  | `results/colour3-green-3x20x3/analysis.json`; README.md:356-365                                                                                        |
| `factors[wording]`             | `results/colour2-9x20x3/analysis.json`; README.md:326-347                                                                                              |
| `factors[lighting]`            | `results/lighting3-3x20x3/analysis.json`; README.md:385-427, 495-496                                                                                   |
| `pending[camera-confirmation]` | PLAN.md:213-229 (run `camera2-7x20x2-fresh`, analysis fixed in advance, starts 2026-12-06 22:00)                                                       |
| `pending[camera-finetune]`     | Stated by Matías; **not in the repository**. PLAN.md:278-280 lists fine-tuning a VLA as out of reach on the 16 GB Mac. Wording needs his confirmation. |

`rate` and `ci` are Wilson 95% intervals as fractions. `deltaPts` and `deltaCi` are the paired
difference against the stock level in percentage points, with a 95% cluster-bootstrap interval
over initial states, rounded from `analysis.json` (so the pooled wording interval reads −1.7 to
+12.1 where the README rounds it to −2 to +12). `p` is a sign-flip permutation test over initial
states; `pHolm` is Holm-adjusted within the run's table. The level without `deltaPts` is the
stock level.

## Updating

Final numbers drop in by editing `results.json`: add a factor (or levels) and change or remove
the `pending` entry. `../data.ts` validates the file and `../data.test.ts` checks it.
