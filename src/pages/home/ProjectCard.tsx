import { Link } from "react-router-dom";
import type { Featured, MinorProject, Project } from "../../content/types";
import { Chip } from "../../components/Chip";
import { Stat } from "../../components/Stat";
import { projectPath, subpagePath } from "../meta";

/** A flagship project: the whole card links to its deep dive; the source link sits on top. */
export function ProjectCard({ project }: { project: Project }) {
  const titleId = `work-${project.slug}`;
  return (
    <article className="work-card" aria-labelledby={titleId}>
      <p className="work-kicker">{project.kicker}</p>
      {project.research && <StatusBadge {...project.research} />}
      <h3 id={titleId} className="work-name">
        <Link to={projectPath(project.slug)} className="work-link">
          {project.name}
        </Link>
      </h3>
      <p className="work-tagline">{project.tagline}</p>
      <p className="work-summary">{project.summary}</p>
      <dl className="work-stats">
        {project.stats.map((stat) => (
          <Stat key={stat.label} {...stat} />
        ))}
      </dl>
      <ul className="work-tags" aria-label="Built with">
        {project.tags.map((tag) => (
          <li key={tag}>
            <Chip>{tag}</Chip>
          </li>
        ))}
      </ul>
      <p className="work-actions">
        <span className="work-more" aria-hidden="true">
          Deep dive →
        </span>
        <span className="work-links">
          {project.subpages?.map((page) => (
            <Link key={page.slug} className="work-source" to={subpagePath(project.slug, page.slug)}>
              {page.label}
              <span className="visually-hidden"> of {project.name}</span> →
            </Link>
          ))}
          <RepoLink name={project.name} repo={project.repo} note={project.repoNote} />
        </span>
      </p>
    </article>
  );
}

/** A smaller project: no deep dive, a link to its repository. */
export function MinorCard({ project }: { project: MinorProject }) {
  return (
    <article className="minor-card">
      <p className="work-kicker">{project.kicker}</p>
      <h3 className="minor-name">
        <a href={project.repo} className="work-link">
          {project.name}
          <span className="visually-hidden"> on GitHub</span>
        </a>
      </h3>
      {project.award && <p className="minor-award">{project.award}</p>}
      <p className="work-summary">{project.summary}</p>
      {project.role && <p className="minor-role">{project.role}</p>}
      <ul className="work-tags" aria-label="Built with">
        {project.tags.map((tag) => (
          <li key={tag}>
            <Chip>{tag}</Chip>
          </li>
        ))}
      </ul>
    </article>
  );
}

/** The source link, or a plain note when the repository is private (no link visitors cannot open). */
function RepoLink({ name, repo, note }: { name: string; repo?: string; note?: string }) {
  if (!repo) return <span className="work-private">{note ?? "Repository private"}</span>;
  return (
    <a className="work-source" href={repo}>
      Source<span className="visually-hidden"> of {name} on GitHub</span> ↗
    </a>
  );
}

/** A research project's status, as text: the color only repeats what the words say. */
export function StatusBadge({ state, label }: NonNullable<Project["research"]>) {
  return (
    <p className={`status-badge is-${state}`}>
      <span className="visually-hidden">Status: </span>
      {label}
    </p>
  );
}

/** A Featured card: one line. The name links to the deep dive when there is one. */
export function FeaturedCard({ item }: { item: Featured }) {
  const extraHref =
    item.extra && !/^https?:/.test(item.extra.href)
      ? import.meta.env.BASE_URL + item.extra.href
      : item.extra?.href;
  return (
    <li className="featured-card">
      <p className="work-kicker">{item.kicker}</p>
      <h3 className="featured-name">
        {item.slug ? (
          <Link to={projectPath(item.slug)} className="work-link">
            {item.name}
          </Link>
        ) : (
          item.name
        )}
      </h3>
      <p className="featured-pitch">{item.pitch}</p>
      <p className="featured-actions">
        {item.extra && (
          <a className="work-source" href={extraHref}>
            {item.extra.label} →
          </a>
        )}
        <RepoLink name={item.name} repo={item.repo} note={item.repoNote} />
      </p>
    </li>
  );
}
