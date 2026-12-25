import { copyOps } from "@/core/copy";
import { applyOps } from "@/core/ops";
import { SAMPLE_PROJECT, sampleOps } from "@/core/sample";
import { initialsOf } from "@/core/style";
import { DEFAULT_BACKGROUND, DEFAULT_GRAPH_SETTINGS, DEFAULT_VIEWPORT, emptyGraph, PALETTE, type Graph } from "@/core/types";
import type { GraphnestDataSource, NewProject, PageGraph, PageInfo, PageSummary, Project, ProjectSummary, UserPreferences } from "./types";

const KEY = "graphnest:trial";
const pageKey = (id: string) => `${KEY}:page:${id}`;

interface StoredProject extends Omit<ProjectSummary, "pageCount"> {
  pageIds: string[];
}
interface Index {
  projects: StoredProject[];
  prefs: UserPreferences;
}
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** An error whose message is written for the person, so the editor shows it as it is. */
class TrialError extends Error {
  shown = true;
}

/**
 * The trial: everything stays in this browser, with no account.
 * shortcut: localStorage holds about 5 MB and pictures can't be uploaded; move to IndexedDB if people outgrow it.
 */
export function createLocalDataSource(storage: () => Store = () => localStorage): GraphnestDataSource & {
  /** Whether this browser holds any trial project. */
  started(): boolean;
  /** Makes the example project and returns where it opens. */
  start(): Promise<Project>;
} {
  const read = <T>(key: string): T | null => {
    try {
      return JSON.parse(storage().getItem(key) ?? "null");
    } catch {
      throw new TrialError("This browser doesn't allow saving on this site, so the trial can't run. A free account works without it.");
    }
  };
  const write = (key: string, value: unknown) => {
    try {
      storage().setItem(key, JSON.stringify(value));
    } catch {
      throw new TrialError("This browser has no space left for the trial. Save it to a free account to keep going.");
    }
  };
  const index = (): Index => read<Index>(KEY) ?? { projects: [], prefs: { customColours: [], ui: {} } };
  const editIndex = <T>(fn: (index: Index) => T): T => {
    const i = index();
    const result = fn(i);
    write(KEY, i);
    return result;
  };
  const project = (i: Index, id: string) => found(i.projects.find((p) => p.id === id));
  const projectOfPage = (i: Index, pageId: string) => found(i.projects.find((p) => p.pageIds.includes(pageId)));
  const page = (id: string) => found(read<PageGraph>(pageKey(id)));
  const touch = (p: StoredProject) => {
    p.updatedAt = new Date().toISOString();
  };
  const summary = ({ page, graph }: PageGraph, position: number): PageSummary => ({ id: page.id, name: page.name, position, nodeCount: Object.keys(graph.nodes).length });
  const expand = ({ pageIds, ...p }: StoredProject): Project => ({ ...p, pageCount: pageIds.length, pages: pageIds.map((id, i) => summary(page(id), i)) });

  const addPage = (projectId: string, name: string, info: Partial<PageInfo> = {}, graph: Graph = emptyGraph()): PageSummary => {
    const data: PageGraph = {
      page: { background: DEFAULT_BACKGROUND, viewport: DEFAULT_VIEWPORT, graphSettings: DEFAULT_GRAPH_SETTINGS, ...info, id: crypto.randomUUID(), projectId, name },
      graph,
      version: 0,
    };
    write(pageKey(data.page.id), data);
    return editIndex((i) => {
      const p = project(i, projectId);
      p.pageIds.push(data.page.id);
      touch(p);
      return summary(data, p.pageIds.length - 1);
    });
  };
  const addProject = ({ name, colour }: NewProject) =>
    editIndex((i) => {
      const id = crypto.randomUUID();
      i.projects.push({ id, name, colour: colour ?? PALETTE[i.projects.length % PALETTE.length], iconText: initialsOf(name), updatedAt: new Date().toISOString(), pageIds: [] });
      return id;
    });

  return {
    started: () => index().projects.length > 0,
    async start() {
      const id = addProject(SAMPLE_PROJECT);
      addPage(id, "Overview", { graphSettings: { ...DEFAULT_GRAPH_SETTINGS, showWeights: true } }, applyOps(emptyGraph(), sampleOps()).graph);
      return expand(project(index(), id));
    },

    listProjects: async () =>
      index().projects.map(({ pageIds, ...p }) => ({ ...p, pageCount: pageIds.length })).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    getProject: async (id) => expand(project(index(), id)),
    async createProject(input) {
      const id = addProject(input);
      addPage(id, "Page 1");
      return expand(project(index(), id));
    },
    updateProject: async (id, patch) =>
      editIndex((i) => {
        const p = project(i, id);
        Object.assign(p, patch, patch.name ? { iconText: initialsOf(patch.name) } : {});
        touch(p);
      }),
    async deleteProject(id) {
      const { pageIds } = project(index(), id);
      editIndex((i) => {
        i.projects = i.projects.filter((p) => p.id !== id);
      });
      for (const pageId of pageIds) storage().removeItem(pageKey(pageId));
    },

    createPage: async (projectId, { name }) => addPage(projectId, name),
    async updatePage(id, { position, ...patch }) {
      const data = page(id);
      if (Object.keys(patch).length) write(pageKey(id), { ...data, page: { ...data.page, ...patch } });
      if (position === undefined) return;
      editIndex((i) => {
        const p = projectOfPage(i, id);
        p.pageIds = p.pageIds.filter((x) => x !== id);
        p.pageIds.splice(position, 0, id);
      });
    },
    async deletePage(id) {
      editIndex((i) => {
        const p = projectOfPage(i, id);
        if (p.pageIds.length < 2) throw new TrialError("A project needs at least one page.");
        p.pageIds = p.pageIds.filter((x) => x !== id);
        touch(p);
      });
      storage().removeItem(pageKey(id));
    },
    async duplicatePage(id) {
      const { page: info, graph } = page(id);
      return addPage(info.projectId, `${info.name} copy`, info, applyOps(emptyGraph(), copyOps(graph)).graph);
    },

    getPageGraph: async (id) => page(id),
    async applyOps(id, ops, baseVersion) {
      const data = page(id);
      if (baseVersion !== data.version) return { ok: false, version: data.version, graph: data.graph }; // edited in another tab
      const version = data.version + 1;
      write(pageKey(id), { ...data, graph: applyOps(data.graph, ops).graph, version });
      editIndex((i) => touch(projectOfPage(i, id)));
      return { ok: true, version };
    },
    async uploadImage() {
      throw new TrialError("Your own pictures need a free account. Save this map to one to add them.");
    },

    getPreferences: async () => index().prefs,
    updatePreferences: async (patch) => editIndex((i) => (i.prefs = { ...i.prefs, ...patch })),
  };
}

function found<T>(x: T | null | undefined): T {
  if (!x) throw new TrialError("This map isn't in this browser. It may have been deleted, or made in another browser.");
  return x;
}
