import { lazy, type ComponentType, type LazyExoticComponent } from "react";

// Each flagship project's page body, one module per project (src/projects/<slug>/Page.tsx),
// loaded on demand so the home page does not ship every visualization. The keys must match the
// slugs in src/content/projects.ts (a unit test checks it).
export const projectPages: Record<string, LazyExoticComponent<ComponentType>> = {
  pulse: lazy(() => import("./pulse/Page")),
  apex: lazy(() => import("./apex/Page")),
  vecdex: lazy(() => import("./vecdex/Page")),
  minillm: lazy(() => import("./minillm/Page")),
  "minillm-metal": lazy(() => import("./minillm-metal/Page")),
  tessera: lazy(() => import("./tessera/Page")),
  precis: lazy(() => import("./precis/Page")),
  "vla-atlas": lazy(() => import("./vla-atlas/Page")),
  "motion-diffusion": lazy(() => import("./motion-diffusion/Page")),
};

// The pages under a deep dive (`subpages` in src/content/projects.ts), keyed "<slug>/<page>", one
// module each at src/projects/<slug>/<page>/Page.tsx. The prerender finds a page's styles by that
// path, and a unit test checks that the keys match the content.
export const subpagePages: Record<string, LazyExoticComponent<ComponentType>> = {
  "vla-atlas/findings": lazy(() => import("./vla-atlas/findings/Page")),
};
