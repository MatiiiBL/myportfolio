# matiiibl.github.io/myportfolio

**Matías Blanco, Computer Engineering at Columbia. I build fast, verified systems from scratch.**

My personal site: who I am, the systems I have built, and how well they work. It is live at
[matiiibl.github.io/myportfolio](https://matiiibl.github.io/myportfolio/).

![The site's share card: name, title and profile line](public/og.png)

<!-- TODO(Matías): add a real screenshot of the home page at docs/media/site.png -->

The home page leads with a live HNSW search (the index behind vecdex) running in the browser,
then a featured block with the strongest work in one line each, the research projects with
their status, the other flagship projects, the smaller ones, experience, toolbox and contact. Each flagship
project has a deep-dive page with an interactive explanation of its core idea and charts of its
measured results, every number taken from the project's own repository.

It is a React 19 and TypeScript app built with Vite. Every page is prerendered to static HTML at
build time, so it loads fast, reads without JavaScript and links straight to any page; the
browser then hydrates it for the interactive parts. There are no analytics or cookies, and the
fonts are self-hosted. The site makes no third-party requests, with one exception: the Apex 3D
replay demo (`public/demos/apex-replay/`, copied from the apex-driverless repository) loads
three.js 0.160.0 and its OrbitControls add-on from the jsDelivr CDN.

Stack: React 19, React Router 7, TypeScript, Vite; d3-scale and d3-shape for the charts; Vitest and Testing Library for unit tests; Playwright with axe-core for end-to-end and accessibility tests; ESLint and Prettier. Deployed to GitHub Pages by GitHub Actions (see [Deploy](#deploy)).

## The projects

The flagship projects, each with a deep-dive page (taglines from `src/content/projects.ts`). The
last two are research in progress; their pages mark pending results as pending:

| Project          | What it is                                                                     | Deep dive                                                                                        | Code                                                                              |
| ---------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| Pulse            | A RISC-V SoC with an INT8 systolic-array NPU.                                  | [/projects/pulse/](https://matiiibl.github.io/myportfolio/projects/pulse/)                       | [MatiiiBL/riscv-npu-soc](https://github.com/MatiiiBL/riscv-npu-soc)               |
| Apex             | An autonomous Formula Student Driverless stack, and the simulator it races in. | [/projects/apex/](https://matiiibl.github.io/myportfolio/projects/apex/)                         | [MatiiiBL/apex-driverless](https://github.com/MatiiiBL/apex-driverless)           |
| vecdex           | Approximate nearest-neighbor search on HNSW graphs.                            | [/projects/vecdex/](https://matiiibl.github.io/myportfolio/projects/vecdex/)                     | [MatiiiBL/HNSW_vector_search](https://github.com/MatiiiBL/HNSW_vector_search)     |
| minillm          | A Llama-architecture inference engine, from scratch.                           | [/projects/minillm/](https://matiiibl.github.io/myportfolio/projects/minillm/)                   | [MatiiiBL/LLM-inference-engine](https://github.com/MatiiiBL/LLM-inference-engine) |
| minillm-metal    | A Metal GPU backend for minillm, with a roofline analysis.                     | [/projects/minillm-metal/](https://matiiibl.github.io/myportfolio/projects/minillm-metal/)       | [MatiiiBL/minillm-metal](https://github.com/MatiiiBL/minillm-metal)               |
| Tessera          | A tensor compiler for Apple silicon.                                           | [/projects/tessera/](https://matiiibl.github.io/myportfolio/projects/tessera/)                   | [MatiiiBL/tessera](https://github.com/MatiiiBL/tessera)                           |
| Précis           | Parallel LLM agents that read and verify research papers.                      | [/projects/precis/](https://matiiibl.github.io/myportfolio/projects/precis/)                     | [MatiiiBL/precis](https://github.com/MatiiiBL/precis)                             |
| vla-atlas        | A failure atlas of a vision-language-action policy in simulation.              | [/projects/vla-atlas/](https://matiiibl.github.io/myportfolio/projects/vla-atlas/)               | [MatiiiBL/vla-atlas](https://github.com/MatiiiBL/vla-atlas)                       |
| motion-diffusion | A diffusion model that generates human motion from an action label.            | [/projects/motion-diffusion/](https://matiiibl.github.io/myportfolio/projects/motion-diffusion/) | [MatiiiBL/motion-diffusion](https://github.com/MatiiiBL/motion-diffusion)         |

vla-atlas also has a findings page, [/projects/vla-atlas/findings/](https://matiiibl.github.io/myportfolio/projects/vla-atlas/findings/): its final camera and lighting results on one page, and its quantisation follow-up by design only, with slots that read "pending" until that study's blinded runs are analysed.

The home page also features JARVIS (a voice front end to my coding agents; no page yet, repository private) and lists smaller projects (memo, WattsGood, ShellC). Each deep dive's page, visualizations and data live in `src/projects/<slug>/`.

## Run it

You need Node 24 (the version CI uses) and npm. `npm ci` installs exactly what `package-lock.json` pins, as CI does; commit the lockfile with any dependency change, or CI's `npm ci` fails.

```sh
npm ci
npm run dev        # http://localhost:5173/myportfolio/
```

## Build and test

| Command                | What it does                                                                                                                                     |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run check`        | Prettier, ESLint, TypeScript, the Vitest unit tests and the production build. Every commit passes it.                                            |
| `npm run build`        | Type-checks, builds the client, holds the home page to its JavaScript budget (`scripts/budget.ts`) and prerenders every page into `dist/`.       |
| `npm run preview`      | Serves `dist/` the way GitHub Pages does (404 page with status 404, trailing-slash redirects, gzip) at http://localhost:4173/myportfolio/.       |
| `npm run e2e`          | Playwright tests against the build, in desktop and mobile Chrome. Run `npx playwright install chromium` once first.                              |
| `npm run share-assets` | Redraws `public/og.png` (the 1200×630 share image) and the PNG icons with headless Chromium. Run it after changing the profile text or the icon. |

The end-to-end tests visit every route and check that it renders and hydrates without console
errors, has no axe accessibility violations in either theme, fits a phone's width, and links only
to pages and anchors that exist. They also check the prerendered HTML, reading without
JavaScript, the theme toggle, navigation and the home page's search demo. Set `E2E_PORT` to run
them on another port when 4173 is taken.

To measure performance the way the quality bar does (Lighthouse, mobile profile):

```sh
npm run build
npm run preview &
npx lighthouse http://localhost:4173/myportfolio/ --chrome-flags="--headless=new" \
  --only-categories=performance,accessibility,best-practices,seo
```

## Structure

```
src/
  content/          typed content: profile, projects and their types (the single source of truth)
  styles/           design tokens (tokens.css) and base styles (global.css)
  components/       the shell, ProjectLayout, Section, Stat, Chip, Figure, the table of contents
    charts/         chart primitives: LineChart, BarChart, ChartFrame, axes, marks, scales
  pages/            Home, NotFound, per-route metadata (meta.ts)
    home/           the HNSW search demo and the project cards
      intro/        the scroll intro over the hero (see below)
  projects/         one folder per flagship project: its page, visualizations, data and tests;
                    a subfolder per page under its deep dive (vla-atlas/findings/)
  entry-server.tsx  renders a route to HTML for the prerender
scripts/
  prerender.ts      writes every route's static HTML, head tags and sitemap.xml into dist/
  budget.ts         fails the build when the home page's JavaScript is over 120 kB gzipped
  serve.ts          serves dist/ like GitHub Pages, for preview, e2e and Lighthouse
  share-assets.ts   draws the share image and the icons in public/
public/             favicon, icons, share image, robots.txt
e2e/                Playwright tests against the production build
docs/site.md        the design contract: structure, content rules, visual language, quality bar
```

## The scroll intro

The top of the home page is a scroll-driven intro. The hero stays pinned for four screens of
scroll while a field of 1,200 particles (Canvas 2D) on its right becomes four of the projects in turn, then settles exactly onto the hero's HNSW graph and hands
over to it:

1. Silicon (Pulse): the 8 × 8 systolic array, with the compute wavefront sweeping it diagonally.
2. Robots (Apex): the cones of a simulated track, with the car lapping it.
3. Models (minillm): the causal attention triangle of one head.
4. Search (vecdex): the nodes and links of the hero's own graph, read from its SVG.

The motion is a pure function of the scroll position, so until its end, scrolling back up
replays it in reverse. It plays once: when the visitor reaches the end (the graph has formed and
the hero's interactive search has taken over, where the stage unpins), it "arrives". The pinned
scroll space collapses and the page scrolls by the same height in the same frame, so nothing on
screen moves, and from then on the top of the page is the hero as the intro left it: no way back
into the animation. It also arrives when the visitor skips past it: the "Skip intro" link, a link
to a section below (the header's, or a project page's "All work"), a visit that starts at a
section of the home page (`/#work`), End, a Page Down that would pass the end, or focus moving
into the hero's search or below the intro. The arrival is remembered for the browser session
(`sessionStorage`), so coming back to the home page, by a link, back and forward or a reload, shows
the arrived hero; a new session plays it again.

It runs only in a window at least 1024 px wide and 600 px tall (`src/pages/home/intro/screen.ts`),
when JavaScript runs and the visitor has not asked for reduced motion. In a smaller window the
formations would be too small to read (a phone) or the stage too squeezed (a short laptop window,
a phone on its side), so there, as with reduced motion, without JavaScript and in the prerendered
HTML, the home page is the plain hero from the first paint. A window that becomes smaller while
the intro plays (a resize, a rotation, split screen), or a visitor who turns on reduced motion
meanwhile, arrives at once, the same way; growing the window again does not bring the intro back.
It also arrives at once when its canvas engine cannot run (its chunk failed to download, or the
browser gives no 2D canvas), so the hero's search is never left hidden.

It is isolated so it can go as easily as it came:

- all of its code, styles, data and unit tests are in `src/pages/home/intro/` (the canvas engine
  is loaded on demand, in its own chunk);
- `src/pages/Home.tsx` mounts it once, as `<Intro>` around `<Hero />`;
- the head script in `index.html` sets `data-intro` on `<html>` to `play` or `arrived` before the
  first paint, so the page has its final height from the start and nothing shifts;
- a small plugin in `vite.config.ts` writes the window condition from `screen.ts` into that head
  script, so the script and the intro's code cannot disagree on it;
- `e2e/intro.spec.ts` tests it, and one test in `e2e/site.spec.ts` waits for it.

**How to remove the intro:** revert the commits that added and changed it, newest first. Every
one of them touches `src/pages/home/intro/`, so this reverts them all, along with the head
script, the mount point, the tests and this section:

```sh
git revert --no-edit $(git log --format=%h -- src/pages/home/intro)
```

Today those are six commits: "Open the home page with a scroll intro through four projects"
(`9f6e85b`), "Play the home page's scroll intro once per session" (`8805daf`), which made it
one-way, "Play the scroll intro only in large windows" (`85aed0e`), "Run unit tests in Node and
give jsdom only to the files that use it" (`748c969`), "Show the hero when the scroll intro's
engine cannot run" (`5d0b851`) and "Stop the scroll intro when the visitor asks for reduced
motion". `748c969` changed the unit test setup for the whole suite and touched the intro only to
give `arrive.test.ts` jsdom, so reverting it puts every test file back on jsdom: the tests pass as
before, more slowly. Leaving it out of the revert stops it at a conflict on that file.

## Deploy

Pushing to `Main` runs `.github/workflows/deploy.yml`: the checks, the build with the prerender
and the end-to-end tests, then it publishes `dist/` to the `gh-pages` branch, which GitHub Pages
serves. Other branches and pull requests run the same checks in `.github/workflows/ci.yml`.

`robots.txt` and `sitemap.xml` are published under `/myportfolio/`. Crawlers only read
`robots.txt` at the root of a host, so the sitemap is there to be submitted to search consoles
directly.
