import { createContext, useContext } from "react";
import { createStore, useStore, type StoreApi } from "zustand";
import { applyOps, type GraphOp } from "@/core/ops";
import { opSchema } from "@/core/schema";
import { groupsShapedBy, separateGroups } from "@/core/spacing";
import type { Graph, Viewport } from "@/core/types";
import type { GraphnestDataSource, PageGraph, PageInfo, PagePatch, UserPreferences } from "@/data-source/types";

/** Modes of the canvas. Group is a command (G), not a mode. */
export type Tool = "select" | "node" | "connect" | "note";
export type Selection =
  | { kind: "none" }
  | { kind: "nodes"; ids: string[] }
  | { kind: "link"; id: string }
  | { kind: "group"; id: string }
  | { kind: "note"; id: string };
export type SaveStatus = "saved" | "saving" | "offline" | "error";

interface HistoryEntry {
  ops: GraphOp[];
  inverse: GraphOp[];
  mergeKey?: string;
}

export interface EditorState {
  ds: GraphnestDataSource;
  page: PageInfo;
  /** What the server has confirmed, at `version`. */
  confirmed: Graph;
  version: number;
  /** What the user sees: confirmed + inflight + pending. */
  graph: Graph;
  inflight: GraphOp[];
  pending: GraphOp[];
  saveStatus: SaveStatus;
  undoStack: HistoryEntry[];
  redoStack: HistoryEntry[];
  selection: Selection;
  tool: Tool;
  viewport: Viewport;
  /** True when the last viewport change should animate (buttons, fit), false for wheel and drag. */
  animateViewport: boolean;
  canvasSize: { w: number; h: number };
  /** Positions while dragging; committed as one moveNodes op on release. */
  live: Record<string, { x: number; y: number }>;
  prefs: UserPreferences;
  search: string;

  commit(ops: GraphOp[], opts?: { mergeKey?: string; select?: Selection }): void;
  undo(): void;
  redo(): void;
  select(s: Selection): void;
  setTool(t: Tool): void;
  setViewport(v: Viewport, animate?: boolean): void;
  setCanvasSize(size: { w: number; h: number }): void;
  setLive(live: Record<string, { x: number; y: number }>): void;
  /** `save: false` changes it on screen only, e.g. while a colour picker is dragged. */
  updatePage(patch: PagePatch, opts?: { save?: boolean }): void;
  updatePrefs(patch: Partial<UserPreferences>): void;
  setSearch(q: string): void;
  flush(): Promise<void>;
  /** The page was deleted: drop queued edits and stop sending anything for it. */
  discard(): void;
}

const queueKey = (pageId: string) => `graphnest:queue:${pageId}`;

export function createEditorStore(ds: GraphnestDataSource, data: PageGraph, prefs: UserPreferences): StoreApi<EditorState> {
  // Ops queued while offline (or before a crash) survive a reload.
  // shortcut: localStorage holds ~5 MB; move the queue to IndexedDB if pages get much bigger.
  const saved = readQueue(data.page.id);
  const graph = saved.length ? applyOps(data.graph, saved).graph : data.graph;

  const store = createStore<EditorState>()((set, get) => {
    const persistQueue = () => {
      const { inflight, pending, page } = get();
      const all = [...inflight, ...pending];
      try {
        if (all.length) localStorage.setItem(queueKey(page.id), JSON.stringify(all));
        else localStorage.removeItem(queueKey(page.id));
      } catch { /* storage full or blocked: the in-memory queue still saves while online */ }
    };

    const pushOps = (applied: GraphOp[], g: Graph) => {
      set({ graph: g, pending: [...get().pending, ...applied], saveStatus: "saving" });
      persistQueue();
      scheduleFlush();
    };

    let timer: ReturnType<typeof setTimeout> | undefined;
    let retryDelay = 1000;
    const scheduleFlush = (delay = 500) => {
      clearTimeout(timer);
      timer = setTimeout(() => void get().flush(), delay);
    };

    let viewportTimer: ReturnType<typeof setTimeout> | undefined;
    let discarded = false;
    const saveViewport = () => {
      viewportTimer = undefined;
      if (discarded) return;
      void ds.updatePage(get().page.id, { viewport: get().viewport }).catch(() => {});
    };

    return {
      ds,
      page: data.page,
      confirmed: data.graph,
      version: data.version,
      graph,
      inflight: [],
      pending: saved,
      saveStatus: saved.length ? "saving" : "saved",
      undoStack: [],
      redoStack: [],
      selection: { kind: "none" },
      tool: "select",
      viewport: data.page.viewport,
      animateViewport: false,
      canvasSize: { w: 800, h: 600 },
      live: {},
      prefs,
      search: "",

      commit(ops, opts = {}) {
        // The server rejects a whole batch with one bad op, which would stall saving, so bad ops never enter the queue.
        const valid = ops.filter((op) => {
          const ok = opSchema.safeParse(op).success;
          if (!ok) console.error("Dropped invalid op", op);
          return ok;
        });
        let r = applyOps(get().graph, valid);
        if (!r.applied.length) return;
        // Groups the edit now crowds move away; the push is part of the same undo step.
        const pinned = groupsShapedBy(r.graph, r.applied);
        const push = pinned && separateGroups(r.graph, pinned);
        if (push) {
          const p = applyOps(r.graph, [push]);
          r = { graph: p.graph, applied: [...r.applied, ...p.applied], inverse: [...p.inverse, ...r.inverse] };
        }
        const { undoStack } = get();
        const last = undoStack.at(-1);
        // Typing or dragging a slider merges into one undo step. The first edit's inverse undoes the run,
        // unless a later edit pushed groups the first one didn't.
        const merged = opts.mergeKey && last?.mergeKey === opts.mergeKey;
        set({
          undoStack: merged
            ? [...undoStack.slice(0, -1), { ops: [...last.ops, ...r.applied], inverse: push ? [...r.inverse, ...last.inverse] : last.inverse, mergeKey: opts.mergeKey }]
            : [...undoStack, { ops: r.applied, inverse: r.inverse, mergeKey: opts.mergeKey }].slice(-200),
          redoStack: [],
          ...(opts.select ? { selection: opts.select } : {}),
        });
        pushOps(r.applied, r.graph);
      },

      undo() {
        const entry = get().undoStack.at(-1);
        if (!entry) return;
        const r = applyOps(get().graph, entry.inverse);
        set({ undoStack: get().undoStack.slice(0, -1), redoStack: [...get().redoStack, entry], selection: { kind: "none" } });
        pushOps(r.applied, r.graph);
      },

      redo() {
        const entry = get().redoStack.at(-1);
        if (!entry) return;
        const r = applyOps(get().graph, entry.ops);
        set({ redoStack: get().redoStack.slice(0, -1), undoStack: [...get().undoStack, { ops: r.applied, inverse: r.inverse }] });
        pushOps(r.applied, r.graph);
      },

      select: (selection) => set({ selection }),
      setTool: (tool) => set({ tool }),
      setLive: (live) => set({ live }),
      setSearch: (search) => set({ search }),

      setCanvasSize: (canvasSize) => set({ canvasSize }),

      setViewport(viewport, animate = false) {
        set({ viewport, animateViewport: animate });
        clearTimeout(viewportTimer);
        viewportTimer = setTimeout(saveViewport, 1000);
      },

      updatePage(patch, { save = true } = {}) {
        set({ page: { ...get().page, ...patch } });
        if (save && !discarded) void ds.updatePage(get().page.id, patch).catch(() => set({ saveStatus: "error" }));
      },

      updatePrefs(patch) {
        set({ prefs: { ...get().prefs, ...patch } });
        void ds.updatePreferences(patch).catch(() => {});
      },

      discard() {
        discarded = true;
        clearTimeout(timer);
        clearTimeout(viewportTimer);
        viewportTimer = undefined;
        set({ pending: [], inflight: [] });
        persistQueue();
      },

      async flush() {
        if (discarded) return;
        // Leaving the page: send a viewport change that is still waiting, so the page reopens where it was left.
        if (viewportTimer) {
          clearTimeout(viewportTimer);
          saveViewport();
        }
        const s = get();
        if (s.inflight.length || !s.pending.length) return;
        const batch = s.pending;
        set({ inflight: batch, pending: [], saveStatus: "saving" });
        try {
          const r = await ds.applyOps(s.page.id, batch, s.version);
          retryDelay = 1000;
          if (r.ok) {
            const confirmed = applyOps(get().confirmed, batch).graph;
            set({ confirmed, version: r.version, inflight: [] });
          } else {
            // Someone saved first: take their ops, replay ours on top, send again.
            const confirmed = applyOps(get().confirmed, r.ops).graph;
            const mine = [...batch, ...get().pending];
            set({ confirmed, version: r.version, inflight: [], pending: mine, graph: applyOps(confirmed, mine).graph });
          }
          persistQueue();
          if (get().pending.length) scheduleFlush(0);
          else set({ saveStatus: "saved" });
        } catch (e) {
          const offline = typeof navigator !== "undefined" && !navigator.onLine;
          set({ inflight: [], pending: [...batch, ...get().pending], saveStatus: offline ? "offline" : "error" });
          persistQueue();
          if (!offline) console.error("Save failed", e);
          // A 4xx (page deleted, signed out) won't fix itself: keep the queue, stop retrying until the next edit.
          const status = (e as { status?: unknown }).status;
          if (typeof status === "number" && status >= 400 && status < 500) return;
          retryDelay = Math.min(retryDelay * 2, 30000);
          scheduleFlush(retryDelay);
        }
      },
    };
  });
  return store;
}

function readQueue(pageId: string): GraphOp[] {
  try {
    return JSON.parse(localStorage.getItem(queueKey(pageId)) ?? "[]");
  } catch {
    return [];
  }
}

export const EditorContext = createContext<StoreApi<EditorState> | null>(null);

export function useEditor<T>(selector: (s: EditorState) => T): T {
  const store = useContext(EditorContext);
  if (!store) throw new Error("useEditor needs an EditorContext");
  return useStore(store, selector);
}

export function useEditorStore(): StoreApi<EditorState> {
  const store = useContext(EditorContext);
  if (!store) throw new Error("useEditorStore needs an EditorContext");
  return store;
}
