import type { Featured, MinorProject, Project } from "./types";

const gh = (repo: string) => `https://github.com/${repo}`;
/** The Apex repository's files at the commit its page's numbers come from. */
const APEX_AT_SOURCE = `${gh("MatiiiBL/apex-driverless")}/blob/2ef8c682f98b0a800d959c146f940d89d7917429`;

// Flagship projects, in the order the home page shows them. Every number is from the project's
// README or committed results (docs/site.md lists the sources).
export const projects: Project[] = [
  {
    slug: "pulse",
    name: "Pulse",
    kicker: "Hardware · SystemVerilog",
    tagline: "A RISC-V SoC with an INT8 systolic-array NPU.",
    summary:
      "A 5-stage pipelined RV32IM CPU driving an 8×8 INT8 systolic-array NPU with its own DMA, " +
      "checked instruction by instruction against a C++ reference simulator. It meets timing at " +
      "40 MHz on an ECP5 FPGA (place and route; not yet run on a board).",
    stats: [
      { value: "115×", label: "faster MNIST on the NPU than the CPU, in RTL simulation" },
      { value: "58.9", label: "of 64 MACs per cycle on a full tile, operands already loaded" },
      { value: "2.86", label: "CoreMark/MHz, 114 iterations/s at 40 MHz" },
    ],
    tags: ["SystemVerilog", "Verilator", "cocotb", "RISC-V", "ECP5", "C++"],
    repo: gh("MatiiiBL/riscv-npu-soc"),
    links: [
      { label: "Design spec", href: `${gh("MatiiiBL/riscv-npu-soc")}/blob/main/docs/spec.md` },
      { label: "NPU notes", href: `${gh("MatiiiBL/riscv-npu-soc")}/blob/main/docs/npu.md` },
    ],
    date: "Nov 2026",
  },
  {
    slug: "apex",
    name: "Apex",
    kicker: "Robotics · C++20",
    tagline: "An autonomous Formula Student Driverless stack, and the simulator it races in.",
    summary:
      "In simulation, starting with no map of the track, lap 1 maps the cones with LiDAR, camera " +
      "and EKF-SLAM; laps 2–10 race a minimum-curvature raceline with model predictive control. " +
      "Every algorithm is written from scratch, down to the QP solvers.",
    stats: [
      {
        value: "33/33",
        label: "simulated ten-lap runs, no cone hit, on 11 fixed tracks also used in development",
      },
      { value: "1.4 cm", label: "median cone-map error after lap 1" },
      { value: "358 µs", label: "MPC p99 on one core (budget 2 ms)" },
    ],
    tags: ["C++20", "EKF-SLAM", "MPC", "Eigen", "CMake", "582 tests"],
    repo: gh("MatiiiBL/apex-driverless"),
    // The docs at the commit the page's numbers come from (src/projects/apex/data/SOURCE.md).
    links: [
      { label: "Design", href: `${APEX_AT_SOURCE}/docs/design.md` },
      { label: "Evaluation", href: `${APEX_AT_SOURCE}/docs/evaluation.md` },
    ],
    date: "Nov 2026",
  },
  {
    slug: "vecdex",
    name: "vecdex",
    kicker: "Vector search · C++20",
    tagline: "Approximate nearest-neighbor search on HNSW graphs.",
    summary:
      "HNSW vector search with NEON SIMD distance kernels, a multithreaded build, crash-safe " +
      "save/load and zero-copy NumPy bindings, benchmarked against FAISS and hnswlib on the same " +
      "harness.",
    stats: [
      { value: "18,000", label: "queries/s at 96.4% recall@10 on SIFT1M" },
      { value: "1.78×", label: "FAISS HNSW with the same parameters" },
      { value: "28 s", label: "to build a 1M-vector index on 10 threads" },
    ],
    tags: ["C++20", "NEON", "pybind11", "libFuzzer", "TSan"],
    repo: gh("MatiiiBL/HNSW_vector_search"),
    links: [
      {
        label: "Benchmark results",
        href: `${gh("MatiiiBL/HNSW_vector_search")}/tree/main/bench/results`,
      },
      {
        label: "Index file format",
        href: `${gh("MatiiiBL/HNSW_vector_search")}/blob/main/docs/FORMAT.md`,
      },
    ],
    date: "Oct 2026",
  },
  {
    slug: "minillm",
    name: "minillm",
    kicker: "LLM inference · C++20",
    tagline: "A Llama-architecture inference engine, from scratch.",
    summary:
      "Runs SmolLM2-135M end to end. Every kernel exists twice: a scalar reference checked " +
      "against PyTorch, and a fast one checked against the reference.",
    stats: [
      { value: "Exact", label: "greedy-token match with PyTorch" },
      { value: "3.8×", label: "smaller weights than f32 with Q8_0 (538 → 143 MB)" },
      { value: "3", label: "sanitizers in CI: ASan, UBSan, TSan" },
    ],
    tags: ["C++20", "bf16 · Q8_0", "Speculative decoding", "Paged KV cache", "doctest"],
    repo: gh("MatiiiBL/LLM-inference-engine"),
    links: [
      {
        label: "Measured errors",
        href: `${gh("MatiiiBL/LLM-inference-engine")}/blob/main/tests/common/tolerances.h`,
      },
      {
        label: "Oracle generator",
        href: `${gh("MatiiiBL/LLM-inference-engine")}/blob/main/oracle/generate.py`,
      },
    ],
    date: "Oct 2026",
  },
  {
    slug: "minillm-metal",
    name: "minillm-metal",
    kicker: "GPU kernels · Metal",
    tagline: "A Metal GPU backend for minillm, with a roofline analysis.",
    summary:
      "Every kernel of SmolLM2-135M's forward pass in Metal Shading Language, checked against " +
      "minillm's scalar reference and PyTorch, and measured against the M4's own memory and " +
      "compute ceilings. On an M4 MacBook Air a 512-token BF16 prefill is 3.48× faster than " +
      "minillm's CPU engine; decoding one sequence is a tie in BF16 and a loss in Q8_0.",
    stats: [
      { value: "3.48×", label: "faster 512-token BF16 prefill than the CPU engine" },
      {
        value: "55%",
        label: "of the M4 GPU's measured matrix-unit ceiling in that prefill, on execution time",
      },
      {
        value: "Exact",
        label: "greedy-token match with the CPU engine over 9 prompts of 96 tokens",
      },
    ],
    tags: ["Metal", "C++20", "Objective-C++", "Python", "doctest"],
    repo: gh("MatiiiBL/minillm-metal"),
    links: [
      {
        label: "Roofline analysis",
        href: `${gh("MatiiiBL/minillm-metal")}/blob/main/docs/roofline.md`,
      },
      { label: "Kernels", href: `${gh("MatiiiBL/minillm-metal")}/blob/main/docs/kernels.md` },
    ],
    date: "Nov 2026",
  },
  {
    slug: "tessera",
    name: "Tessera",
    kicker: "ML compiler · Python",
    tagline: "A tensor compiler for Apple silicon.",
    summary:
      "ONNX models are fused, lowered to a TensorIR-style loop IR, scheduled by an autotuner " +
      "with a learned cost model, and compiled to C with NEON and SME microkernels or to Metal.",
    stats: [
      { value: "4/4", label: "models where its Metal backend beats every baseline" },
      { value: "1.56×", label: "faster GPT-2 than PyTorch on the M4 GPU" },
      { value: "3e-6", label: "max relative error against ONNX Runtime" },
    ],
    tags: ["Python", "C", "NEON · SME", "Metal", "ONNX", "1,374 tests"],
    repo: gh("MatiiiBL/tessera"),
    links: [
      { label: "Design", href: `${gh("MatiiiBL/tessera")}/blob/main/docs/design.md` },
      { label: "Evaluation", href: `${gh("MatiiiBL/tessera")}/blob/main/docs/evaluation.md` },
    ],
    date: "Nov 2026",
  },
  {
    slug: "precis",
    name: "Précis",
    kicker: "LLM agents · Python",
    tagline: "Parallel LLM agents that read and verify research papers.",
    summary:
      "A reader agent navigates each paper with tools, a critic checks every claim against a " +
      "verbatim quote, and failed claims are rewritten and checked again, thousands of papers " +
      "in parallel behind one rate-limit-aware gateway.",
    stats: [
      { value: "166", label: "papers/min under simulated API rate limits" },
      { value: "0", label: "requests paid twice after a SIGKILL" },
      { value: "2,896", label: "arXiv papers parsed (99.2%)" },
    ],
    tags: ["Python", "asyncio", "SQLite", "mypy --strict", "486 tests"],
    repo: gh("MatiiiBL/precis"),
    links: [
      { label: "Design", href: `${gh("MatiiiBL/precis")}/blob/main/docs/design.md` },
      { label: "Evaluation", href: `${gh("MatiiiBL/precis")}/blob/main/docs/evaluation.md` },
    ],
    date: "Nov 2026",
  },
  // Research projects: the home page lists them under Research, with their status. Pending
  // results read "pending", never a number. Sources: vla-atlas README.md, PLAN.md and
  // docs/findings.html at 0cb46c6f681e8da84bf3398088ea730c81fc6371 (github.com/MatiiiBL/vla-atlas);
  // its camera confirmation numbers from run camera2-7x20x2-fresh, analysis by scripts/analyse.py
  // at 0cb46c6, results not yet committed to the repository (src/projects/vla-atlas/data/SOURCE.md;
  // src/projects/vla-atlas/data.test.ts checks these strings against data/results.json);
  // motion-diffusion README.md at 63f1298670da92e93d25d08f0743dbcb706d0f1c.
  {
    slug: "vla-atlas",
    name: "vla-atlas",
    kicker: "Robot learning · Python",
    tagline: "A failure atlas of a vision-language-action policy in simulation.",
    summary:
      "I change one thing at a time about a scene in LIBERO, a simulated robot-manipulation " +
      "benchmark (camera, lighting, object color, whether the instruction names the color), and " +
      "measure how often SmolVLA, a small open vision-language-action policy, still completes " +
      "the task, in paired runs on the same starting layouts and seeds. A confirmation run with " +
      "its analysis fixed in advance did not confirm a camera effect (p = 0.117); in that run, " +
      "secondary, exploratory tests found that turning the camera one way lowered success " +
      "(p = 0.006, 0.012 after Holm correction) and the other way did not (p = 0.511). Lighting, " +
      "color and naming the color show no effect that survives Holm correction on 20 layouts.",
    stats: [
      {
        value: "p 0.117",
        label: "camera trend, both directions, in a test fixed in advance: not confirmed",
      },
      {
        value: "p 0.012",
        label:
          "camera trend one way only, after Holm correction; the other way p 0.511; secondary, " +
          "exploratory",
      },
      { value: "20", label: "starting layouts, the same at every level of a factor" },
    ],
    tags: ["Python", "PyTorch", "MuJoCo", "LIBERO", "SmolVLA", "three.js"],
    repo: gh("MatiiiBL/vla-atlas"),
    research: { state: "in-progress", label: "Camera effect not confirmed; fine-tune scheduled" },
    links: [],
    // The findings write-up (src/projects/vla-atlas/findings/): the final camera and lighting
    // results, and the quantisation follow-up by its design only while its runs are blinded.
    subpages: [
      {
        slug: "findings",
        label: "Findings",
        title: "vla-atlas findings",
        tagline:
          "Where a small robot policy fails when one thing about its scene changes, and how " +
          "sure each answer is.",
        description:
          "The vla-atlas results on one page: SmolVLA in LIBERO under camera and lighting " +
          "changes, one factor at a time, in paired runs with Holm correction. The camera " +
          "effect was not confirmed in a pre-registered run, and a dim-is-better lighting trend " +
          "on 4 layouts vanished on 20. The quantisation follow-up is described by its design " +
          "until its results come in.",
        date: "Dec 2026",
      },
    ],
    date: "Dec 2026",
  },
  {
    slug: "motion-diffusion",
    name: "motion-diffusion",
    kicker: "Generative models · Python",
    tagline: "A diffusion model that generates human motion from an action label.",
    summary:
      "A compact action-conditioned motion diffusion model in the spirit of MDM: a " +
      "3.4M-parameter transformer denoiser trained on CMU motion capture, running end to end on " +
      "a MacBook. The pipeline is built and smoke-tested; the full training run has not " +
      "happened yet, so there are no results.",
    stats: [
      { value: "3.4M", label: "parameters in the transformer denoiser" },
      { value: "7", label: "actions, from walk and run to box and sit/stand" },
      { value: "pending", label: "results: the full training run is scheduled for Dec 9" },
    ],
    tags: ["Python", "PyTorch", "Diffusion", "CMU MoCap", "three.js"],
    repo: gh("MatiiiBL/motion-diffusion"),
    research: { state: "pending", label: "Training scheduled Dec 9" },
    links: [],
    date: "Dec 2026",
  },
];

/** Projects with a research status, in the order the Research section lists them. */
export const researchProjects: Project[] = projects.filter((p) => p.research);

/** The rest of the flagship projects, for Selected work. */
export const workProjects: Project[] = projects.filter((p) => !p.research);

// The home page's Featured block: the strongest work, one sourced line each. Apex, minillm and
// minillm-metal restate their entries above; JARVIS has no page and a private repository
// (jarvis README.md:3-6, 32-33; docs/ARCHITECTURE.md:946-947).
export const featured: Featured[] = [
  {
    name: "Apex",
    slug: "apex",
    kicker: "Robotics · C++20",
    pitch:
      "A Formula Student Driverless stack written from scratch: starting with no map, SLAM with " +
      "an extended Kalman filter maps the cones on lap 1, model predictive control races laps " +
      "2–10, and 33 of 33 simulated runs on 11 fixed tracks hit no cone (the same tracks were " +
      "used during development).",
    repo: gh("MatiiiBL/apex-driverless"),
    extra: { label: "Watch a 3D replay", href: "demos/apex-replay/" },
  },
  {
    name: "vla-atlas",
    slug: "vla-atlas",
    kicker: "Robot learning · Python",
    pitch:
      "Which scene changes break a vision-language-action policy: a confirmation run fixed in " +
      "advance did not confirm a camera effect (p = 0.117), though in that run a secondary, " +
      "exploratory test found success fell when the camera turned one way (p = 0.006, 0.012 " +
      "after Holm correction); lighting, color and naming the color show nothing that survives " +
      "correction.",
    repo: gh("MatiiiBL/vla-atlas"),
  },
  {
    name: "minillm-metal",
    slug: "minillm-metal",
    kicker: "GPU kernels · Metal",
    pitch:
      "Every kernel of SmolLM2-135M's forward pass in Metal, measured against the M4's " +
      "roofline: a 3.48× faster 512-token BF16 prefill than the CPU engine; decode is a tie in " +
      "BF16 and a loss in Q8_0.",
    repo: gh("MatiiiBL/minillm-metal"),
  },
  {
    name: "minillm",
    slug: "minillm",
    kicker: "LLM inference · C++20",
    pitch:
      "A Llama-architecture inference engine in C++20, from scratch, that matches PyTorch's " +
      "greedy tokens exactly on SmolLM2-135M.",
    repo: gh("MatiiiBL/LLM-inference-engine"),
  },
  {
    name: "JARVIS",
    kicker: "Voice agent · Python",
    pitch:
      "A local voice front end to my coding agents: Parakeet hears (150–360 ms per command), " +
      "Kokoro speaks, a Claude Code session acts, and anything outward waits until I say " +
      "“confirm”.",
    repoNote: "Repository private for now",
  },
];

export const minorProjects: MinorProject[] = [
  {
    name: "memo",
    kicker: "Robotics · assistive hardware",
    award: "AI category winner · makeCU",
    summary:
      "A tendon-driven glove (5 servos) designed to help stroke patients open their hand, with a " +
      "virtual target hand, a voice coach and a doctor view.",
    role: "I owned the webcam hand tracking: MediaPipe finger-flexion measurement, calibration and temporal filtering.",
    tags: ["ESP32", "MediaPipe", "TypeScript", "Python"],
    repo: gh("MateoVidalS/makecu-guante"),
  },
  {
    name: "WattsGood",
    kicker: "LLM app · React",
    award: "1st place · 8-hour hackathon",
    summary:
      "A bilingual web app that turns a household's short intake into matching NYC " +
      "energy-assistance programs, rough benefit estimates and links, with Claude and web " +
      "search doing the eligibility reasoning.",
    role: "Built with a 4-person team.",
    tags: ["JavaScript", "React", "Claude API"],
    repo: gh("MatiiiBL/housing-energy-assistance"),
  },
  {
    name: "ShellC",
    kicker: "Systems · POSIX",
    summary:
      "A bash-like Unix shell in C: quote-aware parser, builtins, fork/exec with exit-status " +
      "reporting, SIGPIPE handling, and byte-at-a-time stdin so child processes share input. " +
      "No heap allocation.",
    tags: ["C", "POSIX", "make"],
    repo: gh("MatiiiBL/ShellC"),
  },
];

export function projectBySlug(slug: string): Project | undefined {
  return projects.find((p) => p.slug === slug);
}
