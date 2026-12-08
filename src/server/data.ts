// Server data access. Every function takes the signed-in user's id and only touches that user's rows.
import { and, asc, count, eq, gt, inArray, isNull, sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { applyOps, type GraphOp } from "@/core/ops";
import { initialsOf } from "@/core/style";
import { DEFAULT_BACKGROUND, DEFAULT_GRAPH_SETTINGS, DEFAULT_VIEWPORT, PALETTE, type Graph } from "@/core/types";
import type { ApplyResult, NewProject, PageGraph, PageInfo, PagePatch, PageSummary, Project, ProjectSummary, UserPreferences } from "@/data-source/types";
import { db, type Tx } from "./db";
import { assets, groups, links, nodes, notes, pageOps, pages, projects, userPreferences } from "./schema";

type Conn = typeof db | Tx;

const liveProject = (userId: string, projectId: string) =>
  and(eq(projects.id, projectId), eq(projects.ownerId, userId), isNull(projects.deletedAt));

/** The page if it belongs to the user and neither it nor its project is deleted. */
async function ownedPage(c: Conn, userId: string, pageId: string, lock = false) {
  const q = c
    .select({ page: pages })
    .from(pages)
    .innerJoin(projects, eq(projects.id, pages.projectId))
    .where(and(eq(pages.id, pageId), isNull(pages.deletedAt), eq(projects.ownerId, userId), isNull(projects.deletedAt)));
  const [row] = lock ? await q.for("update", { of: pages }) : await q;
  return row?.page ?? null;
}

async function pageSummaries(c: Conn, projectId: string): Promise<PageSummary[]> {
  const rows = await c
    .select({ id: pages.id, name: pages.name, position: pages.position, nodeCount: count(nodes.id) })
    .from(pages)
    .leftJoin(nodes, eq(nodes.pageId, pages.id))
    .where(and(eq(pages.projectId, projectId), isNull(pages.deletedAt)))
    .groupBy(pages.id)
    .orderBy(asc(pages.position), asc(pages.createdAt));
  return rows;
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
    .leftJoin(pages, and(eq(pages.projectId, projects.id), isNull(pages.deletedAt)))
    .where(and(eq(projects.ownerId, userId), isNull(projects.deletedAt)))
    .groupBy(projects.id);
  return rows
    .map((r) => ({ ...r, updatedAt: new Date(r.updatedAt).toISOString() }))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getProject(userId: string, projectId: string): Promise<Project | null> {
  const [p] = await db.select().from(projects).where(liveProject(userId, projectId));
  if (!p) return null;
  const pageList = await pageSummaries(db, p.id);
  return {
    id: p.id, name: p.name, colour: p.colour, iconText: p.iconText,
    updatedAt: p.updatedAt.toISOString(), pageCount: pageList.length, pages: pageList,
  };
}

export async function createProject(userId: string, input: NewProject): Promise<Project> {
  const id = await db.transaction(async (tx) => {
    const [{ n }] = await tx.select({ n: count() }).from(projects).where(eq(projects.ownerId, userId));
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
  const r = await db.update(projects).set(set).where(liveProject(userId, projectId)).returning({ id: projects.id });
  return r.length > 0;
}

export async function deleteProject(userId: string, projectId: string): Promise<boolean> {
  const r = await db.update(projects).set({ deletedAt: new Date() }).where(liveProject(userId, projectId)).returning({ id: projects.id });
  return r.length > 0;
}

// ── Pages ──────────────────────────────────────────────────────────────────
export async function createPage(userId: string, projectId: string, name: string): Promise<PageSummary | null> {
  const [p] = await db.select({ id: projects.id }).from(projects).where(liveProject(userId, projectId));
  if (!p) return null;
  const [{ max }] = await db.select({ max: sql<number>`coalesce(max(${pages.position}), -1)` }).from(pages).where(eq(pages.projectId, projectId));
  const [row] = await db.insert(pages).values({ projectId, name, position: Number(max) + 1 }).returning();
  return { id: row.id, name: row.name, position: row.position, nodeCount: 0 };
}

export async function updatePage(userId: string, pageId: string, patch: PagePatch): Promise<boolean> {
  return db.transaction(async (tx) => {
    const page = await ownedPage(tx, userId, pageId, true);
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

/** Soft delete. The last page of a project can't be deleted, so a project never has none. */
export async function deletePage(userId: string, pageId: string): Promise<"ok" | "missing" | "last"> {
  return db.transaction(async (tx) => {
    const page = await ownedPage(tx, userId, pageId, true);
    if (!page) return "missing";
    const [{ n }] = await tx.select({ n: count() }).from(pages).where(and(eq(pages.projectId, page.projectId), isNull(pages.deletedAt)));
    if (n <= 1) return "last";
    await tx.update(pages).set({ deletedAt: new Date() }).where(eq(pages.id, pageId));
    return "ok";
  });
}

export async function duplicatePage(userId: string, pageId: string): Promise<PageSummary | null> {
  return db.transaction(async (tx) => {
    const page = await ownedPage(tx, userId, pageId);
    if (!page) return null;
    const graph = await loadGraph(tx, pageId);
    const [{ max }] = await tx.select({ max: sql<number>`coalesce(max(${pages.position}), -1)` }).from(pages).where(eq(pages.projectId, page.projectId));
    const [copy] = await tx
      .insert(pages)
      .values({ projectId: page.projectId, name: `${page.name} copy`, position: Number(max) + 1, background: page.background, viewport: page.viewport, graphSettings: page.graphSettings })
      .returning();
    // Fresh ids for everything, remapping references.
    const ids = new Map<string, string>();
    const re = (id: string | null) => (id ? ids.get(id) ?? null : null);
    for (const id of [...Object.keys(graph.groups), ...Object.keys(graph.nodes), ...Object.keys(graph.links), ...Object.keys(graph.notes)]) ids.set(id, crypto.randomUUID());
    const ops: GraphOp[] = [
      ...Object.values(graph.groups).map((g): GraphOp => ({ type: "addGroup", group: { ...g, id: re(g.id)! } })),
      ...Object.values(graph.nodes).map((n): GraphOp => ({ type: "addNode", node: { ...n, id: re(n.id)!, groupId: re(n.groupId) } })),
      ...Object.values(graph.links).map((l): GraphOp => ({ type: "addLink", link: { ...l, id: re(l.id)!, sourceId: re(l.sourceId)!, targetId: re(l.targetId)! } })),
      ...Object.values(graph.notes).map((n): GraphOp => ({ type: "addNote", note: { ...n, id: re(n.id)!, targetId: re(n.targetId) } })),
    ];
    for (const op of ops) await writeOp(tx, copy.id, op);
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

/** Applies a batch atomically. A stale `baseVersion` gets the ops the client missed instead. */
export async function applyPageOps(userId: string, pageId: string, baseVersion: number, ops: GraphOp[]): Promise<ApplyResult | null> {
  return db.transaction(async (tx) => {
    const page = await ownedPage(tx, userId, pageId, true); // row lock serialises writers of this page
    if (!page) return null;
    if (baseVersion !== page.version) {
      const missed = await tx.select({ ops: pageOps.ops }).from(pageOps)
        .where(and(eq(pageOps.pageId, pageId), gt(pageOps.version, baseVersion))).orderBy(asc(pageOps.version));
      return { ok: false, version: page.version, ops: missed.flatMap((r) => r.ops as GraphOp[]) };
    }
    // Run through the shared reducer first: ops aimed at things that no longer exist are dropped, not fatal.
    const { applied } = applyOps(await loadGraph(tx, pageId), ops);
    if (!applied.length) return { ok: true, version: page.version };
    for (const op of applied) await writeOp(tx, pageId, op);
    const version = page.version + 1;
    await tx.update(pages).set({ version }).where(eq(pages.id, pageId));
    await tx.insert(pageOps).values({ pageId, version, ops: applied });
    return { ok: true, version };
  });
}

async function writeOp(tx: Tx, pageId: string, op: GraphOp): Promise<void> {
  const onPage = (t: { id: AnyPgColumn; pageId: AnyPgColumn }, id: string) => and(eq(t.id, id), eq(t.pageId, pageId));
  switch (op.type) {
    case "addNode": await tx.insert(nodes).values({ ...op.node, pageId }).onConflictDoNothing(); return;
    case "updateNode": await tx.update(nodes).set(op.patch).where(onPage(nodes, op.id)); return;
    case "moveNodes":
      for (const m of op.moves) await tx.update(nodes).set({ x: m.x, y: m.y }).where(onPage(nodes, m.id));
      return;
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

// ── Assets ─────────────────────────────────────────────────────────────────
export async function createAsset(userId: string, a: { id: string; url: string; mime: string; bytes: number; width: number; height: number }) {
  await db.insert(assets).values({ ...a, ownerId: userId });
}

export async function getAsset(userId: string, id: string) {
  const [row] = await db.select().from(assets).where(and(eq(assets.id, id), eq(assets.ownerId, userId)));
  return row ?? null;
}
