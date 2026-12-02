import { Arrow, Block, BlockDiagram } from "../../components/BlockDiagram";

const H = 50;
const GAP = 26;

const LAYER = [
  { title: "RMSNorm → qkv", sub: "one fused [960, 576] weight" },
  { title: "rope_store_kv", sub: "rotate q, k; k, v into the cache" },
  { title: "attention", sub: "split-K SIMD-group · MMA flash from 16–24 rows" },
  { title: "o_proj, + residual", sub: "the add fused into the epilogue" },
  { title: "RMSNorm → SwiGLU", sub: "one fused matvec · two MMA calls + silu_mul" },
  { title: "down_proj, + residual", sub: "the add fused into the epilogue" },
];
const AFTER = [
  { title: "RMSNorm → LM head", sub: "last row of each sequence → [49152]" },
  { title: "commit, wait → host argmax", sub: "one command buffer per pass" },
];

const GROUP_TOP = H + GAP;
const GROUP_HEIGHT = 34 + LAYER.length * (H + 8) + 6;
const AFTER_TOP = GROUP_TOP + GROUP_HEIGHT + GAP;
const HEIGHT = AFTER_TOP + AFTER.length * H + (AFTER.length - 1) * GAP + 2;

function down(y1: number, y2: number) {
  return (
    <Arrow
      points={[
        [200, y1],
        [200, y2 - 2],
      ]}
    />
  );
}

/** The dispatches of one forward pass of SmolLM2-135M on the GPU, in the order they run. */
export function GpuPassDiagram() {
  return (
    <BlockDiagram
      height={HEIGHT}
      title="One forward pass of SmolLM2-135M on the GPU"
      description={
        "Every op of the pass is recorded into one Metal command buffer. An embedding dispatch " +
        "turns token ids into 576-wide rows. Each of 30 layers normalizes them and runs one " +
        "fused q, k, v projection; rope_store_kv rotates queries and keys and writes keys and " +
        "values into the cache; attention runs as a split-K SIMD-group kernel in decode and short " +
        "chunks, and as flash attention on the matrix units from 24 rows (16 over at most 256 " +
        "keys); the output projection adds into the residual in its epilogue; a second norm " +
        "feeds the SwiGLU MLP, one fused matvec for gate, up and their product up to 4 rows and " +
        "two MMA matmuls plus silu_mul above, and the down projection adds into the residual. The " +
        "last row of each sequence goes through the final norm and the LM head. The host " +
        "commits the buffer, waits for it and picks the next token from the logits."
      }
    >
      <Block x={0} y={0} w={400} h={H} title="embedding" sub="token ids [n] → h [n, 576]" />
      {down(H, GROUP_TOP)}
      <Block x={0} y={GROUP_TOP} w={400} h={GROUP_HEIGHT} title="× 30 layers" group />
      {LAYER.map((s, i) => (
        <Block
          key={s.title}
          x={14}
          y={GROUP_TOP + 34 + i * (H + 8)}
          w={372}
          h={H}
          title={s.title}
          sub={s.sub}
          emphasis={s.title === "attention"}
        />
      ))}
      {down(GROUP_TOP + GROUP_HEIGHT, AFTER_TOP)}
      {AFTER.map((s, i) => (
        <g key={s.title}>
          <Block x={0} y={AFTER_TOP + i * (H + GAP)} w={400} h={H} title={s.title} sub={s.sub} />
          {i < AFTER.length - 1 &&
            down(AFTER_TOP + i * (H + GAP) + H, AFTER_TOP + (i + 1) * (H + GAP))}
        </g>
      ))}
    </BlockDiagram>
  );
}
