import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import type { Project, Subpage } from "../content/types";
import { projectPath } from "../pages/meta";
import { TableOfContents } from "./TableOfContents";
import "./ProjectLayout.css";

interface SubpageLayoutProps {
  project: Project;
  page: Subpage;
  /** The page's own sections, written in src/projects/<slug>/<page>/Page.tsx. */
  children: ReactNode;
}

/**
 * The frame of a page under a project's deep dive (a findings write-up): a link back to the deep
 * dive, a header from the page's entry in src/content/projects.ts, and the sections with a table
 * of contents beside them on wide screens. It uses the deep dive's styles, without the headline
 * numbers and tags, which belong to the project.
 */
export function SubpageLayout({ project, page, children }: SubpageLayoutProps) {
  return (
    <article className="project-layout container">
      <header className="project-header">
        <Link to={projectPath(project.slug)} className="project-back">
          ← {project.name}
        </Link>
        <p className="project-kicker">
          {project.kicker} · {page.label}
          <span className="project-date">{page.date}</span>
        </p>
        <h1 className="project-name">{page.title}</h1>
        <p className="project-tagline">{page.tagline}</p>
        <p className="project-links">
          {project.repo ? (
            <a href={project.repo}>Source on GitHub ↗</a>
          ) : (
            <span className="project-private">{project.repoNote ?? "Repository private"}</span>
          )}
          <Link to={projectPath(project.slug)}>The {project.name} deep dive →</Link>
        </p>
      </header>
      <div className="project-main">
        <div className="project-body">{children}</div>
        <TableOfContents bodySelector=".project-body" />
      </div>
    </article>
  );
}
