# Sources of the motion-diffusion page data

Repository: [github.com/MatiiiBL/motion-diffusion](https://github.com/MatiiiBL/motion-diffusion),
branch `main`, commit `63f1298670da92e93d25d08f0743dbcb706d0f1c`.

`status.json` and every fact in the page's prose are from that commit's `README.md`:

- Status, "pipeline built and smoke-tested; the full training run has not happened yet":
  README.md lines 12-13.
- Dataset (CMU Graphics Lab Motion Capture Database, 2,435 trial descriptions, keyword mapping to
  seven actions, per-action trial counts): lines 17-43.
- Method (parser, features, transformer denoiser, schedule, guidance, losses, optimiser): lines
  47-68.
- Evaluation (subject-level split, metrics, the FID caveat): lines 72-82.
- Results table, empty until the training run: lines 86-98.
- Tests, "11 unit tests": line 104.
- Training schedule, Wed 2026-12-09 22:00 to Thu 2026-12-10 07:30: line 115. The run-time figure
  (about 4.5 h) is the README's estimate, lines 138-143, not a measurement.
- Viewer colours and publication: lines 98, 153-156.
- Next steps: lines 176-179. Data credit: lines 183-184.

There are no result numbers yet. When the training run finishes, update `status.json` (set
`status` to `"done"` and add the measured numbers with their file and commit) and this note.
