/** What one account can store on the Free plan. The pricing page and the terms show these numbers. */
export const FREE = {
  projects: 5,
  pages: 500,
  /** Nodes, links, groups and notes together. */
  items: 2_000,
  imageBytes: 25 * 1024 * 1024,
};

/** What this server enforces. `.env.example` turns limits off for people who run their own copy; without the setting they're on. */
export const LIMITS: typeof FREE =
  process.env.ACCOUNT_LIMITS === "off" ? { projects: Infinity, pages: Infinity, items: Infinity, imageBytes: Infinity } : FREE;

/** Changes one person may send to the server, limits on or off. The editor saves at most twice a second. */
export const WRITES_PER_MINUTE = 300;

/** The account is full. The message is shown to the person. */
export class LimitError extends Error {}

const writes = new Map<string, { count: number; until: number }>();

/**
 * Whether this person may send another change now.
 * shortcut: counted on each server, so N servers allow N times as much; count in the database if that ever matters.
 */
export function allowWrite(userId: string, now = Date.now()): boolean {
  const w = writes.get(userId);
  if (w && now < w.until) return ++w.count <= WRITES_PER_MINUTE;
  if (writes.size > 10_000) for (const [id, old] of writes) if (now >= old.until) writes.delete(id);
  writes.set(userId, { count: 1, until: now + 60_000 });
  return true;
}
