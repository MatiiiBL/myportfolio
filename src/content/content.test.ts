import { describe, expect, it } from "vitest";
import { featured, minorProjects, projects, researchProjects, workProjects } from "./projects";
import { projectPages } from "../projects/registry";

describe("content", () => {
  it("gives every flagship project a page and a unique slug", () => {
    const slugs = projects.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(Object.keys(projectPages).sort()).toEqual([...slugs].sort());
  });

  it("links every project to its GitHub repository, or says the repository is private", () => {
    for (const p of [...projects, ...minorProjects, ...featured]) {
      if (p.repo) expect(p.repo).toMatch(/^https:\/\/github\.com\/[\w-]+\/[\w.-]+$/);
      else expect("repoNote" in p && p.repoNote, p.name).toBeTruthy();
    }
  });

  it("never links the private repositories", () => {
    const all = JSON.stringify([projects, minorProjects, featured]);
    expect(all).not.toMatch(/MatiiiBL\/(vla-atlas|jarvis)/i);
  });

  it("splits the flagship projects into research and selected work", () => {
    expect(researchProjects.map((p) => p.slug)).toEqual(["vla-atlas", "motion-diffusion"]);
    expect(researchProjects.length + workProjects.length).toBe(projects.length);
    for (const p of researchProjects) expect(p.research?.label).toBeTruthy();
  });

  it("features the strongest work, linking only to pages that exist", () => {
    expect(featured.map((f) => f.name)).toEqual([
      "Apex",
      "vla-atlas",
      "minillm-metal",
      "minillm",
      "JARVIS",
    ]);
    const slugs = new Set(projects.map((p) => p.slug));
    for (const f of featured) {
      if (f.slug) expect(slugs.has(f.slug), f.name).toBe(true);
      expect(f.pitch).toMatch(/[.”]$/);
    }
  });

  it("states pending results as pending, never as a number", () => {
    for (const p of researchProjects) {
      for (const stat of p.stats) {
        if (/pending|scheduled/i.test(stat.label) && !/preliminary/i.test(stat.label)) {
          expect(stat.value, `${p.slug}: ${stat.label}`).toBe("pending");
        }
      }
    }
  });

  it("keeps cards within their layout limits", () => {
    for (const p of projects) {
      expect(p.tags.length).toBeLessThanOrEqual(6);
      for (const stat of p.stats) expect(stat.value.length).toBeLessThanOrEqual(7);
    }
  });
});
