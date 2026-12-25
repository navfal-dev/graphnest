import { describe, expect, it } from "vitest";
import { applyOps, type GraphOp } from "./ops";
import { arrowHead, curveBetween, hullBox, placeLabels } from "./geometry";
import { initialsOf, inkOn, themeFor, zoomLevel } from "./style";
import { opsBodySchema } from "./schema";
import { GROUP_GAP, HULL_PAD, HULL_PAD_BOTTOM, groupsShapedBy, separateGroups } from "./spacing";
import { emptyGraph, type GraphNode } from "./types";

const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const node = (n: number, extra: Partial<GraphNode> = {}): GraphNode => ({
  id: uid(n), groupId: null, label: `Node ${n}`, sublabel: null, shape: "circle", colour: null,
  size: 30, imageUrl: null, initials: null, x: n * 100, y: 0, data: {}, ...extra,
});

const seeded = () =>
  applyOps(emptyGraph(), [
    { type: "addGroup", group: { id: uid(90), name: "Founders", colour: "#A78BFA", position: 0, collapsed: false, hidden: false } },
    { type: "addNode", node: node(1, { groupId: uid(90) }) },
    { type: "addNode", node: node(2) },
    { type: "addLink", link: { id: uid(50), sourceId: uid(1), targetId: uid(2), label: "founded", directed: true, weight: 3, style: "solid", curve: 0.12 } },
    { type: "addNote", note: { id: uid(70), targetType: "node", targetId: uid(1), text: "hi", x: 10, y: -80, colour: null } },
    { type: "addNote", note: { id: uid(71), targetType: "group", targetId: uid(90), text: "group", x: 0, y: -100, colour: null } },
  ]).graph;

describe("ops", () => {
  it("undoing every kind of edit restores the graph exactly", () => {
    const start = seeded();
    const edits: GraphOp[][] = [
      [{ type: "deleteNodes", ids: [uid(1)] }],
      [{ type: "deleteGroup", id: uid(90) }],
      [{ type: "setNodeGroup", ids: [uid(1), uid(2)], groupId: null }],
      [{ type: "updateNode", id: uid(2), patch: { label: "Renamed", colour: "#2DD4BF" } }],
      [{ type: "moveNodes", moves: [{ id: uid(1), x: 5, y: 6 }, { id: uid(2), x: 7, y: 8 }] }],
      [{ type: "updateLink", id: uid(50), patch: { directed: false, weight: null } }, { type: "deleteLinks", ids: [uid(50)] }],
      [{ type: "updateNote", id: uid(70), patch: { text: "changed" } }, { type: "deleteNote", id: uid(71) }],
    ];
    for (const ops of edits) {
      const r = applyOps(start, ops);
      expect(r.graph).not.toEqual(start);
      expect(applyOps(r.graph, r.inverse).graph).toEqual(start);
    }
  });

  it("deleting a node removes its links and node notes", () => {
    const g = applyOps(seeded(), [{ type: "deleteNodes", ids: [uid(1)] }]).graph;
    expect(Object.keys(g.links)).toHaveLength(0);
    expect(Object.keys(g.notes)).toEqual([uid(71)]);
  });

  it("deleting a group ungroups its nodes and removes its notes", () => {
    const g = applyOps(seeded(), [{ type: "deleteGroup", id: uid(90) }]).graph;
    expect(g.nodes[uid(1)].groupId).toBeNull();
    expect(g.notes[uid(71)]).toBeUndefined();
  });

  it("drops ops that point at missing things instead of failing", () => {
    const r = applyOps(seeded(), [
      { type: "updateNode", id: uid(99), patch: { label: "ghost" } },
      { type: "addLink", link: { id: uid(51), sourceId: uid(1), targetId: uid(99), label: null, directed: false, weight: null, style: "solid", curve: 0 } },
      { type: "addLink", link: { id: uid(52), sourceId: uid(1), targetId: uid(1), label: null, directed: false, weight: null, style: "solid", curve: 0 } },
      { type: "setNodeGroup", ids: [uid(2)], groupId: uid(98) },
      { type: "addNote", note: { id: uid(72), targetType: "node", targetId: uid(99), text: "", x: 0, y: 0, colour: null } },
    ]);
    expect(r.applied).toHaveLength(0);
    expect(r.inverse).toHaveLength(0);
  });

  it("validates op batches at the boundary", () => {
    expect(opsBodySchema.safeParse({ baseVersion: 0, ops: [{ type: "addNode", node: node(1) }] }).success).toBe(true);
    expect(opsBodySchema.safeParse({ baseVersion: 0, ops: [{ type: "addNode", node: { ...node(1), size: 500 } }] }).success).toBe(false);
    expect(opsBodySchema.safeParse({ baseVersion: 0, ops: [{ type: "dropTables" }] }).success).toBe(false);
  });
});

describe("geometry and style", () => {
  it("opposite directions bend to opposite sides", () => {
    const a = { x: 0, y: 0 }, b = { x: 100, y: 0 };
    expect(Math.sign(curveBetween(a, b, 0.2).c.y)).toBe(-Math.sign(curveBetween(b, a, 0.2).c.y));
  });

  it("arrowheads stop at the target's edge", () => {
    const a = { x: 0, y: 0 }, b = { x: 200, y: 0 };
    const { c } = curveBetween(a, b, 0.1);
    const head = arrowHead(a, c, b, 30, 9);
    const [tx, ty] = head.points.split(" ")[0].split(",").map(Number);
    expect(Math.hypot(tx - b.x, ty - b.y)).toBeCloseTo(30, 0);
    // The line ends at the arrow's base, not under it or past its tip.
    const [ex, ey] = head.d.split(" ").slice(-2).map(Number);
    expect(Math.hypot(ex - b.x, ey - b.y)).toBeCloseTo(30 + 9 * Math.cos(0.45), 0);
  });

  it("labels take the first spot clear of nodes and earlier labels, else cover a node, else hide", () => {
    const at = (x: number, y: number) => ({ x, y, w: 10, h: 10 });
    const node = at(0, 0);
    expect(placeLabels([[at(0, 0), at(0, 20)], [at(0, 20), at(0, 40)], [at(0, 0), at(0, 20)], [at(0, 20), at(0, 40)]], [node]))
      .toEqual([1, 1, 0, null]);
  });

  it("hulls wrap all members with padding", () => {
    expect(hullBox([{ x: 0, y: 0, r: 10 }, { x: 100, y: 50, r: 20 }], 5, 40)).toEqual({ x: -15, y: -15, w: 140, h: 125 });
  });

  it("semantic zoom levels, initials and theme", () => {
    expect([zoomLevel(1), zoomLevel(0.7), zoomLevel(0.5), zoomLevel(0.39)]).toEqual(["detail", "detail", "compact", "overview"]);
    expect([initialsOf("Maya Chen"), initialsOf("TechWeek '26"), initialsOf("")]).toEqual(["MC", "TE", "?"]);
    expect([themeFor({ kind: "light" }), themeFor({ kind: "dots" }), themeFor({ kind: "custom", colour: "#F1E8DA" })]).toEqual(["light", "dark", "light"]);
  });
});

describe("ink on a colour", () => {
  it("picks the readable one of black and white, also where brightness alone would mislead", () => {
    expect(["#FBBF24", "#A78BFA", "#EF4444", "#FFFFFF"].map(inkOn)).toEqual(Array(4).fill("#000000"));
    expect(["#4752C4", "#B42318", "#0000FF", "#000000"].map(inkOn)).toEqual(Array(4).fill("#FFFFFF"));
  });
});

describe("what the server accepts", () => {
  const accepts = (op: unknown) => opsBodySchema.safeParse({ baseVersion: 0, ops: [op] }).success;

  it("only takes pictures from this site", () => {
    const withPicture = (imageUrl: string) => accepts({ type: "updateNode", id: uid(1), patch: { imageUrl } });
    expect(withPicture(`/api/assets/${uid(9)}`)).toBe(true);
    expect(withPicture("/nodes/orbit.svg")).toBe(true);
    for (const bad of ["https://evil.example/a.gif", "//evil.example/a.gif", "/\\evil.example", "/\t/evil.example", "javascript:alert(1)"]) expect(withPicture(bad), bad).toBe(false);
  });

  it("skips a change that changes nothing, which the database can't store", () => {
    const g = applyOps(emptyGraph(), [{ type: "addNode", node: node(1) }]).graph;
    expect(applyOps(g, [{ type: "updateNode", id: uid(1), patch: {} }]).applied).toEqual([]);
  });
});

describe("group spacing", () => {
  it("pushes a crowded group away from the one being edited, leaving the gap between their outlines", () => {
    const group = (n: number) => ({ type: "addGroup" as const, group: { id: uid(n), name: `G${n}`, colour: "#A78BFA", position: n, collapsed: false, hidden: false } });
    const g = applyOps(emptyGraph(), [
      group(90), group(91),
      { type: "addNode", node: node(1, { groupId: uid(90), x: 0, y: 0 }) },
      { type: "addNode", node: node(2, { groupId: uid(91), x: 150, y: 20 }) },
    ]).graph;
    const moved = [{ type: "moveNodes", moves: [{ id: uid(1), x: 10, y: 0 }] } as GraphOp];
    const after = applyOps(g, moved).graph;
    const pinned = groupsShapedBy(after, moved)!;
    expect([...pinned]).toEqual([uid(90)]);

    const push = separateGroups(after, pinned)!;
    const spaced = applyOps(after, [push]).graph;
    expect(spaced.nodes[uid(1)]).toMatchObject({ x: 10, y: 0 });
    const box = (n: GraphNode) => hullBox([{ x: n.x, y: n.y, r: n.size }], HULL_PAD, HULL_PAD_BOTTOM)!;
    const a = box(spaced.nodes[uid(1)]), b = box(spaced.nodes[uid(2)]);
    expect(b.x - (a.x + a.w)).toBeGreaterThanOrEqual(GROUP_GAP);
    expect(separateGroups(spaced, pinned)).toBeNull();
  });
});
