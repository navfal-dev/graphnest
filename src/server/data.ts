// Server data access. Every function takes the signed-in user's id and only touches that user's rows.
import { and, asc, count, eq, inArray, lt, ne, notExists, or, sql, sum, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { copyOps } from "@/core/copy";
import { applyOps, type GraphOp } from "@/core/ops";
import { initialsOf } from "@/core/style";
import { DEFAULT_BACKGROUND, DEFAULT_GRAPH_SETTINGS, DEFAULT_VIEWPORT, PALETTE, type Graph } from "@/core/types";
import type { ApplyResult, NewProject, PageGraph, PageInfo, PagePatch, PageSummary, Project, ProjectSummary, UserPreferences } from "@/data-source/types";
import { db, type Tx } from "./db";
import { LimitError, LIMITS } from "./limits";
import { assets, groups, links, nodes, notes, pages, projects, user, userPreferences } from "./schema";
import { removeUploads } from "./uploads";

type Conn = typeof db | Tx;

const ownProject = (userId: string, projectId: string) => and(eq(projects.id, projectId), eq(projects.ownerId, userId));

/** The page if it belongs to the user. */
async function ownedPage(c: Conn, userId: string, pageId: string) {
  const [row] = await c
    .select({ page: pages })
    .from(pages)
    .innerJoin(projects, eq(projects.id, pages.projectId))
    .where(and(eq(pages.id, pageId), eq(projects.ownerId, userId)));
  return row?.page ?? null;
}

/**
 * First step of every transaction that changes a user's projects or pages: they run one at a time per user. So saves to a page never
 * mix, two requests at once can't both squeeze in under a limit, and two deletes can't both take a project's last page.
 */
const lockUser = (tx: Tx, userId: string) => tx.select({ id: user.id }).from(user).where(eq(user.id, userId)).for("no key update");

async function pageSummaries(c: Conn, projectId: string): Promise<PageSummary[]> {
  const rows = await c
    .select({ id: pages.id, name: pages.name, position: pages.position, nodeCount: count(nodes.id) })
    .from(pages)
    .leftJoin(nodes, eq(nodes.pageId, pages.id))
    .where(eq(pages.projectId, projectId))
    .groupBy(pages.id)
    .orderBy(asc(pages.position), asc(pages.createdAt));
  return rows;
}

// ── Limits ─────────────────────────────────────────────────────────────────
// The editor turns "pricing page" into a link (src/editor/Message.tsx).
const full = (n: number, what: string) =>
  new LimitError(`Your account is at its limit of ${n.toLocaleString("en")} ${what}. Delete some to make room, or see your options on the pricing page.`);

const countProjects = async (c: Conn, userId: string) => (await c.select({ n: count() }).from(projects).where(eq(projects.ownerId, userId)))[0].n;

async function countPages(c: Conn, userId: string) {
  const [{ n }] = await c.select({ n: count() }).from(pages).innerJoin(projects, eq(projects.id, pages.projectId)).where(eq(projects.ownerId, userId));
  return n;
}

async function countItems(c: Conn, userId: string, exceptPageId?: string) {
  let total = 0;
  for (const t of [nodes, links, groups, notes]) {
    const [{ n }] = await c.select({ n: count() }).from(t).innerJoin(pages, eq(pages.id, t.pageId)).innerJoin(projects, eq(projects.id, pages.projectId))
      .where(and(eq(projects.ownerId, userId), exceptPageId ? ne(t.pageId, exceptPageId) : undefined));
    total += n;
  }
  return total;
}

const countImageBytes = async (c: Conn, userId: string) => Number((await c.select({ n: sum(assets.bytes) }).from(assets).where(eq(assets.ownerId, userId)))[0].n ?? 0);

/** What the account holds, counted the same way as its limits. */
export async function getUsage(userId: string): Promise<typeof LIMITS> {
  const [projects, pages, items, imageBytes] = await Promise.all([countProjects(db, userId), countPages(db, userId), countItems(db, userId), countImageBytes(db, userId)]);
  return { projects, pages, items, imageBytes };
}

async function checkPageRoom(tx: Tx, userId: string) {
  if ((await countPages(tx, userId)) >= LIMITS.pages) throw full(LIMITS.pages, "pages");
}

const sizeOf = (g: Graph) => [g.nodes, g.links, g.groups, g.notes].reduce((n, part) => n + Object.keys(part).length, 0);

/** Throws if `size` items on this page, plus what the user's other pages hold, is over the limit. */
async function checkItemRoom(tx: Tx, userId: string, pageId: string, size: number) {
  if (size + (await countItems(tx, userId, pageId)) > LIMITS.items) throw full(LIMITS.items, "nodes, links, groups and notes");
}

// ── Projects ───────────────────────────────────────────────────────────────
export async function listProjects(userId: string): Promise<ProjectSummary[]> {
  const rows = await db
    .select({
      id: projects.id, name: projects.name, colour: projects.colour, iconText: projects.iconText,
      updatedAt: sql<Date>`greatest(${projects.updatedAt}, coalesce(max(${pages.updatedAt}), ${projects.updatedAt}))`,
      pageCount: count(pages.id),
    })
    .from(projects)
    .leftJoin(pages, eq(pages.projectId, projects.id))
    .where(eq(projects.ownerId, userId))
    .groupBy(projects.id);
  return rows
    .map((r) => ({ ...r, updatedAt: new Date(r.updatedAt).toISOString() }))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getProject(userId: string, projectId: string): Promise<Project | null> {
  const [p] = await db.select().from(projects).where(ownProject(userId, projectId));
  if (!p) return null;
  const pageList = await pageSummaries(db, p.id);
  return {
    id: p.id, name: p.name, colour: p.colour, iconText: p.iconText,
    updatedAt: p.updatedAt.toISOString(), pageCount: pageList.length, pages: pageList,
  };
}

export async function createProject(userId: string, input: NewProject): Promise<Project> {
  const id = await db.transaction(async (tx) => {
    await lockUser(tx, userId);
    const n = await countProjects(tx, userId);
    if (n >= LIMITS.projects) throw full(LIMITS.projects, "projects");
    await checkPageRoom(tx, userId);
    const [p] = await tx
      .insert(projects)
      .values({ ownerId: userId, name: input.name, colour: input.colour ?? PALETTE[n % PALETTE.length], iconText: initialsOf(input.name), position: n })
      .returning({ id: projects.id });
    await tx.insert(pages).values({ projectId: p.id, name: "Page 1" });
    return p.id;
  });
  return (await getProject(userId, id))!;
}

export async function updateProject(userId: string, projectId: string, patch: Partial<NewProject>): Promise<boolean> {
  const set = { ...patch, ...(patch.name ? { iconText: initialsOf(patch.name) } : {}) };
  const r = await db.update(projects).set(set).where(ownProject(userId, projectId)).returning({ id: projects.id });
  return r.length > 0;
}

export async function deleteProject(userId: string, projectId: string): Promise<boolean> {
  const images = await db.transaction(async (tx) => {
    await lockUser(tx, userId);
    const shown = await imagesOn(tx, eq(pages.projectId, projectId));
    const r = await tx.delete(projects).where(ownProject(userId, projectId)).returning({ id: projects.id }); // pages and their contents cascade
    return r.length ? dropUnusedImages(tx, userId, shown) : null;
  });
  if (!images) return false;
  await removeUploads(images);
  return true;
}

// ── Pages ──────────────────────────────────────────────────────────────────
export async function createPage(userId: string, projectId: string, name: string): Promise<PageSummary | null> {
  return db.transaction(async (tx) => {
    await lockUser(tx, userId);
    const [p] = await tx.select({ id: projects.id }).from(projects).where(ownProject(userId, projectId));
    if (!p) return null;
    await checkPageRoom(tx, userId);
    const [{ max }] = await tx.select({ max: sql<number>`coalesce(max(${pages.position}), -1)` }).from(pages).where(eq(pages.projectId, projectId));
    const [row] = await tx.insert(pages).values({ projectId, name, position: Number(max) + 1 }).returning();
    return { id: row.id, name: row.name, position: row.position, nodeCount: 0 };
  });
}

export async function updatePage(userId: string, pageId: string, patch: PagePatch): Promise<boolean> {
  return db.transaction(async (tx) => {
    await lockUser(tx, userId);
    const page = await ownedPage(tx, userId, pageId);
    if (!page) return false;
    if (patch.position !== undefined && patch.position !== page.position) {
      // Move the page in its project's order, shifting the pages in between.
      const list = await pageSummaries(tx, page.projectId);
      const ids = list.map((p) => p.id).filter((id) => id !== pageId);
      ids.splice(Math.max(0, Math.min(patch.position, ids.length)), 0, pageId);
      for (const [i, id] of ids.entries()) await tx.update(pages).set({ position: i }).where(eq(pages.id, id));
    }
    const rest = { ...patch };
    delete rest.position;
    if (Object.keys(rest).length) await tx.update(pages).set(rest).where(eq(pages.id, pageId));
    return true;
  });
}

/** The last page of a project can't be deleted, so a project never has none. */
export async function deletePage(userId: string, pageId: string): Promise<"ok" | "missing" | "last"> {
  const r = await db.transaction(async (tx) => {
    await lockUser(tx, userId);
    const page = await ownedPage(tx, userId, pageId);
    if (!page) return "missing";
    const [{ n }] = await tx.select({ n: count() }).from(pages).where(eq(pages.projectId, page.projectId));
    if (n <= 1) return "last";
    const shown = await imagesOn(tx, eq(pages.id, pageId));
    await tx.delete(pages).where(eq(pages.id, pageId)); // nodes, links, groups and notes cascade
    return dropUnusedImages(tx, userId, shown);
  });
  if (typeof r === "string") return r;
  await removeUploads(r);
  return "ok";
}

export async function duplicatePage(userId: string, pageId: string): Promise<PageSummary | null> {
  return db.transaction(async (tx) => {
    await lockUser(tx, userId);
    const page = await ownedPage(tx, userId, pageId);
    if (!page) return null;
    await checkPageRoom(tx, userId);
    const graph = await loadGraph(tx, pageId);
    const [{ max }] = await tx.select({ max: sql<number>`coalesce(max(${pages.position}), -1)` }).from(pages).where(eq(pages.projectId, page.projectId));
    const [copy] = await tx
      .insert(pages)
      .values({ projectId: page.projectId, name: `${page.name} copy`, position: Number(max) + 1, background: page.background, viewport: page.viewport, graphSettings: page.graphSettings })
      .returning();
    await checkItemRoom(tx, userId, copy.id, sizeOf(graph));
    for (const op of copyOps(graph)) await writeOp(tx, copy.id, op);
    return { id: copy.id, name: copy.name, position: copy.position, nodeCount: Object.keys(graph.nodes).length };
  });
}

// ── Graph ──────────────────────────────────────────────────────────────────
export async function loadGraph(c: Conn, pageId: string): Promise<Graph> {
  // Sequential: inside a transaction all queries share one connection.
  const gs = await c.select().from(groups).where(eq(groups.pageId, pageId)).orderBy(asc(groups.position));
  const ns = await c.select().from(nodes).where(eq(nodes.pageId, pageId));
  const ls = await c.select().from(links).where(eq(links.pageId, pageId));
  const nts = await c.select().from(notes).where(eq(notes.pageId, pageId));
  const g: Graph = { nodes: {}, links: {}, groups: {}, notes: {} };
  for (const r of gs) g.groups[r.id] = { id: r.id, name: r.name, colour: r.colour, position: r.position, collapsed: r.collapsed, hidden: r.hidden };
  for (const r of ns) g.nodes[r.id] = {
    id: r.id, groupId: r.groupId, label: r.label, sublabel: r.sublabel, shape: r.shape as Graph["nodes"][string]["shape"],
    colour: r.colour, size: r.size, imageUrl: r.imageUrl, initials: r.initials, x: r.x, y: r.y, data: r.data,
  };
  for (const r of ls) g.links[r.id] = {
    id: r.id, sourceId: r.sourceId, targetId: r.targetId, label: r.label, directed: r.directed,
    weight: r.weight, style: r.style as Graph["links"][string]["style"], curve: r.curve,
  };
  for (const r of nts) g.notes[r.id] = {
    id: r.id, targetType: r.targetType as Graph["notes"][string]["targetType"], targetId: r.targetId, text: r.text, x: r.x, y: r.y, colour: r.colour,
  };
  return g;
}

export async function getPageGraph(userId: string, pageId: string): Promise<PageGraph | null> {
  const page = await ownedPage(db, userId, pageId);
  if (!page) return null;
  const info: PageInfo = {
    id: page.id, projectId: page.projectId, name: page.name,
    background: { ...DEFAULT_BACKGROUND, ...page.background },
    viewport: { ...DEFAULT_VIEWPORT, ...page.viewport },
    graphSettings: { ...DEFAULT_GRAPH_SETTINGS, ...page.graphSettings },
  };
  return { page: info, graph: await loadGraph(db, pageId), version: page.version };
}

/** Applies a batch atomically. A stale `baseVersion` gets the page as it is now instead. */
export async function applyPageOps(userId: string, pageId: string, baseVersion: number, ops: GraphOp[]): Promise<ApplyResult | null> {
  return db.transaction(async (tx) => {
    await lockUser(tx, userId);
    const page = await ownedPage(tx, userId, pageId);
    if (!page) return null;
    const before = await loadGraph(tx, pageId);
    if (baseVersion !== page.version) return { ok: false, version: page.version, graph: before };
    // Run through the shared reducer first: ops aimed at things that no longer exist are dropped, not fatal.
    const { applied, graph } = applyOps(before, ops);
    if (!applied.length) return { ok: true, version: page.version };
    if (sizeOf(graph) > sizeOf(before)) await checkItemRoom(tx, userId, pageId, sizeOf(graph));
    for (const op of applied) await writeOp(tx, pageId, op);
    const version = page.version + 1;
    await tx.update(pages).set({ version }).where(eq(pages.id, pageId));
    return { ok: true, version };
  });
}

async function writeOp(tx: Tx, pageId: string, op: GraphOp): Promise<void> {
  const onPage = (t: { id: AnyPgColumn; pageId: AnyPgColumn }, id: string) => and(eq(t.id, id), eq(t.pageId, pageId));
  switch (op.type) {
    case "addNode": await tx.insert(nodes).values({ ...op.node, pageId }).onConflictDoNothing(); return;
    case "updateNode": await tx.update(nodes).set(op.patch).where(onPage(nodes, op.id)); return;
    case "moveNodes": {
      // One statement, however many moves. A node listed twice ends where its last move says, as in applyOps.
      const moves = [...new Map(op.moves.map((m) => [m.id, m])).values()];
      const rows = sql.join(moves.map((m) => sql`(${m.id}::uuid, ${m.x}::real, ${m.y}::real)`), sql`, `);
      await tx.execute(sql`update nodes set x = m.x, y = m.y, updated_at = now() from (values ${rows}) as m (id, x, y) where nodes.id = m.id and nodes.page_id = ${pageId}`);
      return;
    }
    case "deleteNodes":
      await tx.delete(notes).where(and(eq(notes.pageId, pageId), eq(notes.targetType, "node"), inArray(notes.targetId, op.ids)));
      await tx.delete(nodes).where(and(eq(nodes.pageId, pageId), inArray(nodes.id, op.ids))); // links cascade
      return;
    case "addLink": await tx.insert(links).values({ ...op.link, pageId }).onConflictDoNothing(); return;
    case "updateLink": await tx.update(links).set(op.patch).where(onPage(links, op.id)); return;
    case "deleteLinks": await tx.delete(links).where(and(eq(links.pageId, pageId), inArray(links.id, op.ids))); return;
    case "addGroup": await tx.insert(groups).values({ ...op.group, pageId }).onConflictDoNothing(); return;
    case "updateGroup": await tx.update(groups).set(op.patch).where(onPage(groups, op.id)); return;
    case "deleteGroup":
      await tx.delete(notes).where(and(eq(notes.pageId, pageId), eq(notes.targetType, "group"), eq(notes.targetId, op.id)));
      await tx.delete(groups).where(onPage(groups, op.id)); // nodes' group_id → null via FK
      return;
    case "setNodeGroup": await tx.update(nodes).set({ groupId: op.groupId }).where(and(eq(nodes.pageId, pageId), inArray(nodes.id, op.ids))); return;
    case "addNote": await tx.insert(notes).values({ ...op.note, pageId }).onConflictDoNothing(); return;
    case "updateNote": await tx.update(notes).set(op.patch).where(onPage(notes, op.id)); return;
    case "deleteNote": await tx.delete(notes).where(onPage(notes, op.id)); return;
  }
}

// ── Preferences ────────────────────────────────────────────────────────────
export async function getPreferences(userId: string): Promise<UserPreferences> {
  const [p] = await db.select().from(userPreferences).where(eq(userPreferences.userId, userId));
  return { customColours: p?.customColours ?? [], ui: p?.ui ?? {} };
}

export async function updatePreferences(userId: string, patch: Partial<UserPreferences>): Promise<UserPreferences> {
  const current = await getPreferences(userId);
  const next = { customColours: patch.customColours ?? current.customColours, ui: { ...current.ui, ...patch.ui } };
  await db.insert(userPreferences).values({ userId, ...next }).onConflictDoUpdate({ target: userPreferences.userId, set: next });
  return next;
}

// ── Images ─────────────────────────────────────────────────────────────────
export async function createAsset(userId: string, a: { id: string; url: string; mime: string; bytes: number; width: number; height: number }) {
  const unused = await db.transaction(async (tx) => {
    await lockUser(tx, userId);
    let dropped: string[] = [];
    if ((await countImageBytes(tx, userId)) + a.bytes > LIMITS.imageBytes) {
      dropped = await dropUnusedImages(tx, userId);
      if ((await countImageBytes(tx, userId)) + a.bytes > LIMITS.imageBytes) {
        throw new LimitError(`Your account's ${LIMITS.imageBytes / 1024 / 1024} MB for images is full. Delete a page or project with images to make room, or see your options on the pricing page.`);
      }
    }
    await tx.insert(assets).values({ ...a, ownerId: userId });
    return dropped;
  });
  await removeUploads(unused);
}

export async function getAsset(userId: string, id: string) {
  const [row] = await db.select().from(assets).where(and(eq(assets.id, id), eq(assets.ownerId, userId)));
  return row ?? null;
}

/** Before an account is deleted: its image files, which the database can't delete for us. */
export async function deleteUserImages(userId: string): Promise<void> {
  const rows = await db.delete(assets).where(eq(assets.ownerId, userId)).returning({ id: assets.id });
  await removeUploads(rows.map((r) => r.id));
}

async function imagesOn(tx: Tx, where: SQL): Promise<string[]> {
  const rows = await tx.selectDistinct({ url: nodes.imageUrl }).from(nodes).innerJoin(pages, eq(pages.id, nodes.pageId)).where(where);
  return rows.flatMap((r) => r.url ?? []);
}

/**
 * Forgets the user's images that no node shows any more, and returns their ids so the files can go once the transaction is saved.
 * Images from the last hour stay unless they are in `removed` (they were on something just deleted): the node may not be saved yet.
 * shortcut: undoing "remove image" after this ran shows a broken image; track when an image was last shown if that ever comes up.
 */
async function dropUnusedImages(tx: Tx, userId: string, removed: string[] = []): Promise<string[]> {
  const old = lt(assets.createdAt, sql`now() - interval '1 hour'`);
  const shown = tx.select({ one: sql`1` }).from(nodes).innerJoin(pages, eq(pages.id, nodes.pageId)).innerJoin(projects, eq(projects.id, pages.projectId))
    .where(and(eq(nodes.imageUrl, assets.url), eq(projects.ownerId, userId)));
  const rows = await tx.delete(assets)
    .where(and(eq(assets.ownerId, userId), removed.length ? or(old, inArray(assets.url, removed)) : old, notExists(shown)))
    .returning({ id: assets.id });
  return rows.map((r) => r.id);
}
