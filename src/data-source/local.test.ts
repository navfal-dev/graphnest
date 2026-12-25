import { beforeEach, describe, expect, it } from "vitest";
import { createLocalDataSource } from "./local";
import { moveProject } from "./move";
import type { GraphnestDataSource } from "./types";

class FakeStorage {
  data = new Map<string, string>();
  full = false;
  getItem = (k: string) => this.data.get(k) ?? null;
  removeItem = (k: string) => void this.data.delete(k);
  setItem = (k: string, v: string) => {
    if (this.full) throw new DOMException("full", "QuotaExceededError");
    this.data.set(k, v);
  };
}

const names = (g: { nodes: Record<string, { label: string }> }) => Object.values(g.nodes).map((n) => n.label).sort();
const node = (label: string) => ({ id: crypto.randomUUID(), groupId: null, label, sublabel: null, shape: "circle" as const, colour: null, size: 30, imageUrl: null, initials: null, x: 0, y: 0, data: {} });

let storage: FakeStorage;
let trial: ReturnType<typeof createLocalDataSource>;
beforeEach(() => {
  storage = new FakeStorage();
  trial = createLocalDataSource(() => storage);
});

describe("trial in the browser", () => {
  it("starts with the example and keeps edits after a reload", async () => {
    expect(trial.started()).toBe(false);
    const { pages } = await trial.start();
    const before = await trial.getPageGraph(pages[0].id);
    expect(Object.keys(before.graph.nodes)).toHaveLength(11);
    await trial.applyOps(pages[0].id, [{ type: "addNode", node: node("Mine") }], 0);

    const reloaded = createLocalDataSource(() => storage);
    expect(reloaded.started()).toBe(true);
    expect(names((await reloaded.getPageGraph(pages[0].id)).graph)).toContain("Mine");
    // A second tab that hasn't seen that edit gets the page as it is now, and doesn't overwrite it.
    expect(await reloaded.applyOps(pages[0].id, [{ type: "addNode", node: node("Theirs") }], 0)).toMatchObject({ ok: false, version: 1 });
  });

  it("reorders, duplicates and deletes pages, and leaves nothing behind", async () => {
    const p = await trial.createProject({ name: "Trip" });
    const second = await trial.createPage(p.id, { name: "Two" });
    await trial.updatePage(second.id, { position: 0 });
    expect((await trial.getProject(p.id)).pages.map((x) => x.name)).toEqual(["Two", "Page 1"]);
    await trial.duplicatePage(second.id);
    expect((await trial.getProject(p.id)).pages.map((x) => x.name)).toEqual(["Two", "Page 1", "Two copy"]);
    await trial.deletePage(second.id);
    await trial.deleteProject(p.id);
    expect([...storage.data.keys()]).toEqual(["graphnest:trial"]);
  });

  it("says so when the browser is out of space", async () => {
    const { pages } = await trial.start();
    storage.full = true;
    await expect(trial.applyOps(pages[0].id, [{ type: "addNode", node: node("Mine") }], 0)).rejects.toThrow(/no space left/);
  });
});

describe("moving a trial map to an account", () => {
  it("copies every page and then removes the original", async () => {
    const shared = new FakeStorage(); // stands in for the account
    const target = createLocalDataSource(() => shared);
    const p = await trial.start();
    await trial.createPage(p.id, { name: "Empty" });
    const before = (await trial.getPageGraph(p.pages[0].id)).graph;

    const id = await moveProject(trial, target, p.id);
    const moved = await target.getProject(id);
    expect(moved.pages.map((x) => x.name)).toEqual(["Overview", "Empty"]);
    const after = await target.getPageGraph(moved.pages[0].id);
    expect(names(after.graph)).toEqual(names(before));
    expect(Object.keys(after.graph.links)).toHaveLength(Object.keys(before.links).length);
    expect(Object.keys(after.graph.notes)).toHaveLength(Object.keys(before.notes).length);
    expect(after.page.graphSettings.showWeights).toBe(true);
    expect(await trial.listProjects()).toEqual([]);
  });

  it("keeps the original and cleans up when saving fails part way", async () => {
    const shared = new FakeStorage();
    const working = createLocalDataSource(() => shared);
    const failing: GraphnestDataSource = { ...working, applyOps: () => Promise.reject(new Error("offline")) };
    const p = await trial.start();
    await expect(moveProject(trial, failing, p.id)).rejects.toThrow("offline");
    expect(await working.listProjects()).toEqual([]);
    expect((await trial.getProject(p.id)).pages).toHaveLength(1);
  });
});
