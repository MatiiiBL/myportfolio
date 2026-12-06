import raw from "./data/status.json";

// Loads data/status.json (copied from the repository's README, see data/SOURCE.md) and checks its
// shape, so a hand edit that breaks it fails the unit test and the build instead of the page.

export type StatusKind = "done" | "pending";

export interface StatusItem {
  id: string;
  title: string;
  status: StatusKind;
  /** ISO date (YYYY-MM-DD) the item is scheduled for, when there is one. */
  date?: string;
  description: string;
}

export interface MotionStatus {
  source: { repo: string; commit: string };
  status: StatusItem[];
  viewer: { status: StatusKind; url?: string };
}

const isKind = (v: unknown): v is StatusKind => v === "done" || v === "pending";
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

export function parseStatus(input: unknown): MotionStatus {
  if (!isObj(input)) throw new Error("status: not an object");
  const { source, status, viewer } = input;
  if (!isObj(source) || typeof source.repo !== "string" || typeof source.commit !== "string")
    throw new Error("status: bad source");
  if (!/^[0-9a-f]{40}$/.test(source.commit)) throw new Error("status: commit must be a full SHA");
  if (!Array.isArray(status) || status.length === 0) throw new Error("status: no items");
  const ids = new Set<string>();
  const items = status.map((item: unknown, i): StatusItem => {
    if (!isObj(item)) throw new Error(`status[${i}]: not an object`);
    const { id, title, description, date } = item;
    if (typeof id !== "string" || typeof title !== "string" || typeof description !== "string")
      throw new Error(`status[${i}]: missing id, title or description`);
    if (ids.has(id)) throw new Error(`status[${i}]: duplicate id ${id}`);
    ids.add(id);
    if (!isKind(item.status)) throw new Error(`status[${i}]: status must be done or pending`);
    if (date !== undefined && (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)))
      throw new Error(`status[${i}]: date must be YYYY-MM-DD`);
    return { id, title, description, status: item.status, ...(date ? { date } : {}) };
  });
  if (!isObj(viewer) || !isKind(viewer.status)) throw new Error("status: bad viewer");
  if (viewer.url !== undefined && typeof viewer.url !== "string")
    throw new Error("status: viewer url must be a string");
  return {
    source: { repo: source.repo, commit: source.commit },
    status: items,
    viewer: { status: viewer.status, ...(viewer.url ? { url: viewer.url } : {}) },
  };
}

const MONTHS =
  "January February March April May June July August September October November December".split(
    " ",
  );

/** "2026-12-09" -> "9 December 2026", without time zones (the date is a calendar day). */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[(m ?? 1) - 1]} ${y}`;
}

export const STATUS = parseStatus(raw);
export const SOURCE = STATUS.source;
