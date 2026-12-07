import { Arrow, Block, BlockDiagram, Label } from "../../components/BlockDiagram";

// The example of design/spec-decoding-and-paged-kv.md §3.1: sequence A holds 37 tokens at
// block size 16; B = fork(A), then 5 tokens appended. A's table entries sit above the pool
// blocks they name and B's below, so every arrow is straight.

const COL = 104;
const BW = 76;
const center = (c: number) => c * COL + 6 + BW / 2;

const A_TOP = 0;
const POOL_TOP = 168;
const POOL_H = 48;
const B_TOP = 250;
const ENTRY_H = 44;

const POOL = [
  { title: "block 4", sub: "refcount 2", shared: true },
  { title: "block 9", sub: "refcount 2", shared: true },
  { title: "block 2", sub: "refcount 1", shared: false },
  { title: "block 7", sub: "refcount 1", shared: false },
];
const A = [
  { col: 0, sub: "pos 0–15" },
  { col: 1, sub: "pos 16–31" },
  { col: 2, sub: "pos 32–36" },
];
const B = [
  { col: 0, sub: "pos 0–15" },
  { col: 1, sub: "pos 16–31" },
  { col: 3, sub: "pos 32–41" },
];

/** Two sequences sharing blocks of the pool by reference count, with one copy-on-write. */
export function PagedKvDiagram() {
  return (
    <BlockDiagram
      height={B_TOP + 92}
      title="Block tables, a fork and copy-on-write"
      description={
        "A paged KV cache with block size 16. Sequence A holds 37 tokens: its three block-table " +
        "entries name pool blocks 4, 9 and 2, for positions 0 to 15, 16 to 31 and 32 to 36. " +
        "Sequence B is a fork of A with 5 more tokens. Its first two entries name the same " +
        "blocks 4 and 9, so their reference counts are 2 and nothing was copied. Its third entry " +
        "names block 7: B's first append would have written into block 2, which A also holds, " +
        "so block 2's five filled slots were first copied into the fresh block 7 " +
        "(copy-on-write). Blocks 2 and 7 have reference count 1."
      }
    >
      <Block x={0} y={A_TOP} w={2 * COL + 88} h={88} title="sequence A · 37 tokens" group />
      {A.map((e, i) => (
        <g key={`a${i}`}>
          <Block
            x={e.col * COL + 6}
            y={A_TOP + 32}
            w={BW}
            h={ENTRY_H}
            title={`entry ${i}`}
            sub={e.sub}
          />
          <Arrow
            points={[
              [center(e.col), A_TOP + 32 + ENTRY_H],
              [center(e.col), POOL_TOP - 2],
            ]}
          />
        </g>
      ))}

      <Label at={[396, POOL_TOP - 10]} anchor="end" text="block pool" />
      {POOL.map((b, i) => (
        <Block
          key={b.title}
          x={i * COL + 6}
          y={POOL_TOP}
          w={BW}
          h={POOL_H}
          title={b.title}
          sub={b.sub}
          emphasis={b.shared}
        />
      ))}
      <Arrow
        points={[
          [2 * COL + 6 + BW, POOL_TOP + POOL_H / 2],
          [3 * COL + 4, POOL_TOP + POOL_H / 2],
        ]}
      />
      <Label
        at={[2 * COL + 6 + BW + 13, POOL_TOP + POOL_H + 18]}
        anchor="middle"
        text="copy on write"
      />

      <Block x={0} y={B_TOP} w={400} h={92} title="" group />
      {B.map((e, i) => (
        <g key={`b${i}`}>
          <Block
            x={e.col * COL + 6}
            y={B_TOP + 12}
            w={BW}
            h={ENTRY_H}
            title={`entry ${i}`}
            sub={e.sub}
          />
          <Arrow
            points={[
              [center(e.col), B_TOP + 12],
              [center(e.col), POOL_TOP + POOL_H + 2],
            ]}
          />
        </g>
      ))}
      <Label at={[12, B_TOP + 78]} text="sequence B = fork(A) + 5 tokens · 42 tokens" />
    </BlockDiagram>
  );
}
