// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Page from "./Page";

// What the page shows once the quantisation study's numbers are in. The numbers here are made up
// for the test and never reach data/quantisation.json, which stays blinded until the analysis
// runs (see findings.test.tsx).

vi.mock("./quantisation", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./quantisation")>();
  const raw = (await import("./data/quantisation.json")).default;
  const file = JSON.parse(JSON.stringify(raw)) as {
    status: string;
    tests: Record<string, unknown>[];
    rates: Record<string, unknown>[];
  };
  file.status = "final";
  const base = {
    deltaPts: -6,
    deltaCi: [-14.5, 2.5],
    p: 0.2,
    pHolm: 0.4,
    logitAgrees: true,
    decision: "not significant",
    scaleNote: false,
    floorStop: false,
    layouts: 40,
    blocks: 120,
  };
  file.tests.forEach((t, i) => {
    if (i === 0) t.result = base;
    else if (i === 1) t.result = { ...base, decision: "supported", pHolm: 0.01, scaleNote: true };
    else if (i === 2) t.result = { ...base, floorStop: true };
    else {
      t.result = null;
      t.missing = "No data: the arm was stopped before lighting ran";
    }
  });
  for (const r of file.rates) r.result = { succeeded: 20, n: 40, rate: 0.5, ci: [0.352, 0.648] };
  return { ...actual, QUANTISATION: actual.parseQuantisation(file) };
});

describe("the findings page with final quantisation results", () => {
  it("drops the blinded wording and shows each test's decision with its flags", () => {
    render(
      <MemoryRouter>
        <Page />
      </MemoryRouter>,
    );
    const results = screen.getByRole("region", { name: "Quantisation results" });
    expect(screen.queryByText(/coming Dec 2026/)).not.toBeInTheDocument();
    expect(screen.queryByText(/slots marked pending/)).not.toBeInTheDocument();
    expect(within(results).queryByText("pending")).not.toBeInTheDocument();
    const [tests] = within(results).getAllByRole("table");
    if (!tests) throw new Error("no tests table");
    const row = (id: string) => within(tests).getByRole("row", { name: new RegExp(`^${id}:`) });
    expect(row("H1a")).toHaveTextContent(
      "Not significant; no evidence that int8 quantisation, as simulated here, increases the " +
        "camera drop; an extra drop larger than 14.5 points is excluded at 95%",
    );
    expect(row("H1b")).toHaveTextContent(/Supported.*the size in points depends on the scale/);
    expect(row("H2a")).toHaveTextContent(/floor stop/);
    const missing = within(row("H2b")).getByRole("cell", { name: /No data/ });
    expect(missing).toHaveAttribute("colspan", "3");
    expect(row("H2c")).toHaveTextContent(/No data/);
  });
});
