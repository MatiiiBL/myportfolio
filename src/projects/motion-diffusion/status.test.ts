import { describe, expect, it } from "vitest";
import raw from "./data/status.json";
import { STATUS, formatDate, parseStatus } from "./status";

const clone = () => JSON.parse(JSON.stringify(raw)) as Record<string, unknown>;

describe("the motion-diffusion status loader", () => {
  it("loads the committed status: pipeline done, training and evaluation pending", () => {
    expect(STATUS.source.commit).toBe("63f1298670da92e93d25d08f0743dbcb706d0f1c");
    expect(STATUS.status.map((s) => [s.id, s.status])).toEqual([
      ["pipeline", "done"],
      ["training", "pending"],
      ["evaluation", "pending"],
    ]);
    expect(STATUS.status[1]?.date).toBe("2026-12-09");
    expect(STATUS.viewer.status).toBe("pending");
  });

  it("rejects a short commit, an unknown status, a bad date and duplicate ids", () => {
    const short = clone();
    short.source = { repo: "x", commit: "63f1298" };
    expect(() => parseStatus(short)).toThrow(/full SHA/);

    const unknown = clone();
    setRow(unknown, 0, "status", "running");
    expect(() => parseStatus(unknown)).toThrow(/done or pending/);

    const date = clone();
    setRow(date, 1, "date", "Dec 9");
    expect(() => parseStatus(date)).toThrow(/YYYY-MM-DD/);

    const dup = clone();
    setRow(dup, 1, "id", "pipeline");
    expect(() => parseStatus(dup)).toThrow(/duplicate/);

    expect(() => parseStatus(null)).toThrow();
  });

  it("formats a calendar date without shifting it by time zone", () => {
    expect(formatDate("2026-12-09")).toBe("9 December 2026");
  });
});

function setRow(doc: Record<string, unknown>, i: number, key: string, value: unknown): void {
  const row = (doc.status as Record<string, unknown>[])[i];
  if (!row) throw new Error(`no row ${i}`);
  row[key] = value;
}
