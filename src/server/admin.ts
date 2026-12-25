// The numbers behind the admin page. Counts and dates only: it never reads what's in people's maps.
import { sql } from "drizzle-orm";
import { db } from "./db";
import { LIMITS } from "./limits";

/** Whether this is the person who runs this copy. Anyone can sign up with an address that isn't theirs, so only a confirmed one counts. */
export function isOwner(user: { email: string; emailVerified: boolean } | undefined, ownerEmail = process.env.ADMIN_EMAIL): boolean {
  const owner = ownerEmail?.trim().toLowerCase();
  return Boolean(owner) && user?.emailVerified === true && user.email.toLowerCase() === owner;
}

const GB = 1024 ** 3, DAY = 86_400_000;
/** What Neon's free plan holds (December 2026). Change these when you move to another plan. */
const HOSTING = { database: 1 * GB, images: 5 * GB };

export type AccountRow = { id: string; name: string; email: string; joined: Date; lastActive: Date; projects: number; items: number; imageBytes: number; nearLimit: boolean };

/** Months until it's full if every month adds as much as the last 30 days did; null when nothing was added. */
export const monthsLeft = (used: number, added: number, max: number) => (added > 0 ? Math.max(0, (max - used) / added) : null);

/** New accounts in each of the last 12 weeks, oldest first. */
export function byWeek(joined: Date[], now: number) {
  return Array.from({ length: 12 }, (_, i) => {
    const from = now - (12 - i) * 7 * DAY;
    return { from: new Date(from), count: joined.filter((d) => +d > from && +d <= from + 7 * DAY).length };
  });
}

/** shortcut: counts everything on every visit; fine for some thousands of accounts, store daily totals beyond that. */
export async function getAdminStats() {
  const now = Date.now();
  type Row = { id: string; name: string; email: string; joined: string; last_active: string; projects: number; items: number; new_items: number; bytes: string; new_bytes: string };
  const [{ rows }, { rows: [size] }, { rows: interested }] = await Promise.all([
    db.execute<Row>(sql`
      select u.id, u.name, u.email, u.created_at as joined,
        greatest(u.created_at, s.seen, p.edited) as last_active,
        coalesce(p.projects, 0)::int as projects,
        coalesce(i.items, 0)::int as items, coalesce(i.new_items, 0)::int as new_items,
        coalesce(a.bytes, 0) as bytes, coalesce(a.new_bytes, 0) as new_bytes
      from "user" u
      left join (select user_id, max(updated_at) as seen from session group by 1) s on s.user_id = u.id
      left join (
        select pr.owner_id, count(distinct pr.id) as projects, max(pg.updated_at) as edited
        from projects pr left join pages pg on pg.project_id = pr.id group by 1
      ) p on p.owner_id = u.id
      left join (
        select pr.owner_id, count(*) as items, count(*) filter (where x.created_at > now() - interval '30 days') as new_items
        from (
          select page_id, created_at from nodes union all select page_id, created_at from links
          union all select page_id, created_at from groups union all select page_id, created_at from notes
        ) x join pages pg on pg.id = x.page_id join projects pr on pr.id = pg.project_id group by 1
      ) i on i.owner_id = u.id
      left join (
        select owner_id, sum(bytes) as bytes, sum(bytes) filter (where created_at > now() - interval '30 days') as new_bytes from assets group by 1
      ) a on a.owner_id = u.id
      order by last_active desc`),
    db.execute<{ bytes: string }>(sql`select pg_database_size(current_database()) as bytes`),
    db.execute<{ email: string; name: string | null; asked: string }>(sql`
      select i.email, u.name, i.created_at as asked from pro_interest i left join "user" u on u.email = i.email order by i.created_at desc`),
  ]);

  const accounts: AccountRow[] = rows.map((r) => {
    const { id, name, email, projects, items } = r, imageBytes = Number(r.bytes);
    const nearLimit = Math.max(projects / LIMITS.projects, items / LIMITS.items, imageBytes / LIMITS.imageBytes) >= 0.8;
    return { id, name, email, projects, items, imageBytes, nearLimit, joined: new Date(r.joined), lastActive: new Date(r.last_active) };
  });
  const total = (key: "items" | "new_items" | "bytes" | "new_bytes") => rows.reduce((n, r) => n + Number(r[key]), 0);
  const since = (key: "joined" | "lastActive", days: number) => accounts.filter((a) => +a[key] > now - days * DAY).length;
  const database = Number(size.bytes), images = total("bytes");
  // The database doesn't say how much it grew, so take the share of what's in it that is new.
  const databaseAdded = total("items") ? (database * total("new_items")) / total("items") : 0;
  return {
    accounts,
    interested: interested.map((i) => ({ ...i, asked: new Date(i.asked) })),
    newThisWeek: since("joined", 7),
    activeThisWeek: since("lastActive", 7),
    activeThisMonth: since("lastActive", 30),
    nearLimit: accounts.filter((a) => a.nearLimit).length,
    items: total("items"),
    weeks: byWeek(accounts.map((a) => a.joined), now),
    storage: [
      { label: "Database", used: database, max: HOSTING.database, months: monthsLeft(database, databaseAdded, HOSTING.database) },
      { label: "Images", used: images, max: HOSTING.images, months: monthsLeft(images, total("new_bytes"), HOSTING.images) },
    ],
  };
}
