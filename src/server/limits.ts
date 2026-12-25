/** What one account can store. On your own server, change these numbers. */
export const LIMITS = {
  projects: 100,
  pages: 500,
  /** Nodes, links, groups and notes together. */
  items: 20_000,
  imageBytes: 50 * 1024 * 1024,
  /** Changes sent to the server. The editor saves at most twice a second. */
  writesPerMinute: 300,
};

/** The account is full. The message is shown to the person. */
export class LimitError extends Error {}

const writes = new Map<string, { count: number; until: number }>();

/**
 * Whether this person may send another change now.
 * shortcut: counted on each server, so N servers allow N times as much; count in the database if that ever matters.
 */
export function allowWrite(userId: string, now = Date.now()): boolean {
  const w = writes.get(userId);
  if (w && now < w.until) return ++w.count <= LIMITS.writesPerMinute;
  if (writes.size > 10_000) for (const [id, old] of writes) if (now >= old.until) writes.delete(id);
  writes.set(userId, { count: 1, until: now + 60_000 });
  return true;
}
