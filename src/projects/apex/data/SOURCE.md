# Sources

Every file comes from the Apex repository,
[github.com/MatiiiBL/apex-driverless](https://github.com/MatiiiBL/apex-driverless).
`results.json` and `strategy.json` are from commit `2ef8c682f98b0a800d959c146f940d89d7917429`,
the head of `main` on 2026-12-07; `replay.json` was recorded at the earlier commit
`442528b6452fcca24b986a463a1169e893cb3ee9` (below). Every run is simulated: the car, its sensors
and the track are the repository's simulator.

## `replay.json`

One recorded run: the default car on the `mixed` reference layout, seed 1, config
`results/runs/configs/replay.json`, the same run as the repository's `docs/img/replay.gif` at
commit `442528b6452fcca24b986a463a1169e893cb3ee9`. The recording is not committed upstream
(750 KB), so it was produced from that commit:

```sh
make PRESET=release build
build/release/apps/apex replay --config results/runs/configs/replay.json --out replay.json
```

The run reports 10 laps in 262.96 s with no penalty, lap 1 in 41.72 s and a best lap of
24.52 s. It predates the exploration planner's change that made lap 1 3.3 s faster on average
(`docs/evaluation.md` at the commit of `results.json`, lines 20-23); the repository re-recorded
its `replay.gif` after that change (commit `7190446646d13010eb3eca554fa32eb27f6740f6`), and the
config is unchanged. The replay here was not re-recorded: its lap 1 (41.72 s) is close to the
`mixed` layout's mean lap 1 at `442528b6452fcca24b986a463a1169e893cb3ee9` (41.83 s over three
seeds, `docs/evaluation.md` line 138), against 38.86 s at the commit of `results.json` (line 143).
Its gap to the 36.75 s mean over all 11 tracks is partly the layout's and partly the commit's. The
file keeps, downsampled without visible loss at the page's scale:

| Key                      | From the recording                                                  | Reduction                                                   |
| ------------------------ | ------------------------------------------------------------------- | ----------------------------------------------------------- |
| `x`, `y`, `yaw`, `speed` | `frames` (true pose and speed, 20 Hz on average)                    | linearly resampled every 0.1 s; cm, mrad, cm/s integers     |
| `cones`                  | `track.cones` (the true cones)                                      | cm integers; color 0 blue, 1 yellow, 2 big orange           |
| `landmarks`              | `maps` (the estimator's map, logged every second of lap 1)          | final position, and the time from which it stays in the map |
| `paths`, `raceline`      | `references` (the trajectory the controller follows, as it changes) | cm integers                                                 |
| `laps`                   | timing-line crossings in `frames`; lap times from `result.laps`     | agree to 0.02 s                                             |
| `transitions`, `summary` | `result`                                                            | rounded for display                                         |

## `results.json`

At commit `2ef8c682f98b0a800d959c146f940d89d7917429`. The evaluation files there give the
numbers of the runs made at commit `8e568dc4b6f3701227100486dde7b57b8bc441a2`
(`docs/evaluation.md`, line 9; `results/runs/README.md`, line 3).

| Key           | File                          | Where                                                    |
| ------------- | ----------------------------- | -------------------------------------------------------- |
| `baseline`    | `results/runs/README.md`      | "Baseline: the full stack against the oracles" (means)   |
| `compute`     | `docs/evaluation.md`          | "Compute" (full stack, one core of an Apple M4)          |
| `noise`       | `results/runs/README.md`      | "Ablation: sensor noise" (cones at ×4: evaluation.md)    |
| `controllers` | `docs/evaluation.md`          | "Tracking", the controller ablation                      |
| `mpcQp`       | `results/control/qp_bench.md` | warm-started p50 per QP, both solvers, tolerance 1e-6    |
| `racelineQp`  | `docs/planning.md`            | "QP solver", benchmark against OSQP                      |
| `tracks`      | `docs/evaluation.md`          | the per-track table (means over the stack's three seeds) |

## `strategy.json`

The race-strategy runs of `docs/strategy.md`, section 10 (R1 to R4). First copied at commit
`8ba8e4c3743326736b04526bd5f37a571e929325`; `results/strategy/` is identical at
`2ef8c682f98b0a800d959c146f940d89d7917429`, where section 10 changed only the stock car's lead
from "6.0-7.4 %" to "5.9-7.4 %" (`docs/strategy.md`, line 732), a figure this page gives in
seconds instead. Each run is one ten-lap `apex run` with the opt-in
tyre and battery truth models on, using the provisional, uncalibrated parameters (the calibration
run R0 has not been made). The configs are in `results/strategy/configs/`, the results in
`results/strategy/runs/`, the tables in `results/strategy/README.md`.

| Key         | Run files (`results/strategy/runs/`)                                | Fields kept                                                                                                            |
| ----------- | ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `s1`        | `s1_<track>_{stock,constant,plan}.json`, seed 1                     | `total_time` (s, 2 decimals), `powertrain.energy_wh` and `powertrain.t_tyre_max` (1 decimal), each lap's `grip_factor` |
| `s2`        | `s2_mixed_{constant,plan}.json`, `..._seed2.json`, `..._seed3.json` | `total_time`, `powertrain.energy_wh`; every lap's action is 40 kW with full regeneration                               |
| `mixedLaps` | `s1_mixed_{stock,constant,plan}.json`                               | `laps` (s, 2 decimals, lap 1 first) and the plan's `grip_factor` for laps 2 to 10                                      |

`noStrategy` is the repository's `stock` car: the stack with no strategy layer, grip factor 0.70,
80 kW, no regeneration. Every one of these runs completed with no cone hit and no off-course
excursion. The `replan` runs are not copied: each gave the same time as `plan`.
