import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GraphOp } from "@/core/ops";
import { DEFAULT_BACKGROUND, DEFAULT_GRAPH_SETTINGS, DEFAULT_VIEWPORT, emptyGraph, type GraphNode } from "@/core/types";
import type { ApplyResult, GraphnestDataSource } from "@/data-source/types";
import { createEditorStore } from "./store";

const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const node = (n: number): GraphNode => ({
  id: uid(n), groupId: null, label: `Node ${n}`, sublabel: null, shape: "circle", colour: null,
  size: 30, imageUrl: null, initials: null, x: n * 100, y: 0, data: {},
});
const page = { id: uid(900), projectId: uid(901), name: "Page", background: DEFAULT_BACKGROUND, viewport: DEFAULT_VIEWPORT, graphSettings: DEFAULT_GRAPH_SETTINGS };

function setup(replies: ApplyResult[], graph = emptyGraph()) {
  const sent: GraphOp[][] = [];
  const ds = {
    applyOps: vi.fn(async (_pageId: string, ops: GraphOp[]) => {
      sent.push(ops);
      return replies.shift()!;
    }),
  } as unknown as GraphnestDataSource;
  const store = createEditorStore(ds, { page, graph, version: 0 }, { customColours: [], ui: {} });
  return { store, sent };
}

describe("editor store saving", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("replays local edits on top of a page someone else saved first, then resends them", async () => {
    const theirs = { ...emptyGraph(), nodes: { [uid(2)]: node(2) } };
    const { store, sent } = setup([{ ok: false, version: 1, graph: theirs }, { ok: true, version: 2 }]);

    store.getState().commit([{ type: "addNode", node: node(1) }]);
    await store.getState().flush(); // 409: their node arrives, mine is queued again
    expect(Object.keys(store.getState().graph.nodes).sort()).toEqual([uid(1), uid(2)]);
    expect(store.getState().pending).toHaveLength(1);

    await store.getState().flush();
    expect(sent[1]).toEqual(sent[0]);
    expect(store.getState().version).toBe(2);
    expect(Object.keys(store.getState().confirmed.nodes).sort()).toEqual([uid(1), uid(2)]);
    expect(store.getState().saveStatus).toBe("saved");
  });

  it("keeps invalid ops out of the queue, so one bad edit can't stall saving", () => {
    const { store } = setup([], { ...emptyGraph(), nodes: { [uid(1)]: node(1) } });
    vi.spyOn(console, "error").mockImplementation(() => {});
    store.getState().commit([{ type: "updateNode", id: uid(1), patch: { size: 999 } }]);
    expect(store.getState().pending).toHaveLength(0);
    expect(store.getState().graph.nodes[uid(1)].size).toBe(30);
    store.getState().commit([{ type: "updateNode", id: uid(1), patch: { size: 40 } }]);
    expect(store.getState().pending).toHaveLength(1);
  });

  it("says when a page setting wasn't saved, and sends it again", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const updatePage = vi.fn().mockRejectedValueOnce(new Error("down")).mockResolvedValue(undefined);
    const store = createEditorStore({ updatePage } as unknown as GraphnestDataSource, { page, graph: emptyGraph(), version: 0 }, { customColours: [], ui: {} });

    store.getState().updatePage({ name: "A" });
    await vi.advanceTimersByTimeAsync(0);
    expect(store.getState()).toMatchObject({ saveStatus: "error", saveError: expect.stringContaining("couldn't save") });

    await vi.advanceTimersByTimeAsync(2000);
    expect(updatePage).toHaveBeenLastCalledWith(page.id, { name: "A" });
    expect(updatePage).toHaveBeenCalledTimes(2);
    expect(store.getState()).toMatchObject({ saveStatus: "saved", saveError: null });
  });
});
