// Editing commands shared by the toolbar, the canvas and keyboard shortcuts.
import type { Point } from "@/core/geometry";
import type { GraphOp } from "@/core/ops";
import { PALETTE, type Graph, type GraphNode } from "@/core/types";
import type { StoreApi } from "zustand";
import type { EditorState } from "./store";
import { fitViewport, stepZoom, zoomAround } from "./viewport";

type Store = StoreApi<EditorState>;
const uuid = () => crypto.randomUUID();

export function newNode(at: Point, extra: Partial<GraphNode> = {}): GraphNode {
  return { id: uuid(), groupId: null, label: "New node", sublabel: null, shape: "circle", colour: null, size: 30, imageUrl: null, initials: null, x: Math.round(at.x), y: Math.round(at.y), data: {}, ...extra };
}

export function addNodeAt(store: Store, at: Point) {
  const node = newNode(at);
  store.getState().commit([{ type: "addNode", node }], { select: { kind: "nodes", ids: [node.id] } });
  store.getState().setTool("select");
}

export function addLink(store: Store, sourceId: string, targetId: string) {
  const s = store.getState();
  if (sourceId === targetId) return;
  const id = uuid();
  const curve = Object.values(s.graph.links).some((l) => l.sourceId === targetId && l.targetId === sourceId) ? 0.2 : 0.12;
  s.commit([{ type: "addLink", link: { id, sourceId, targetId, label: null, directed: s.page.graphSettings.directedByDefault, weight: null, style: "solid", curve } }],
    { select: { kind: "link", id } });
}

/** Tab in the Connect tool: a new node linked to the selected one, placed to its right. */
export function addConnectedNode(store: Store) {
  const s = store.getState();
  if (s.selection.kind !== "nodes" || s.selection.ids.length !== 1) return;
  const from = s.graph.nodes[s.selection.ids[0]];
  const siblings = Object.values(s.graph.links).filter((l) => l.sourceId === from.id).length;
  const node = newNode({ x: from.x + 170, y: from.y + (siblings % 2 ? 1 : -1) * Math.ceil(siblings / 2) * 90 }, { groupId: from.groupId, shape: from.shape });
  s.commit([
    { type: "addNode", node },
    { type: "addLink", link: { id: uuid(), sourceId: from.id, targetId: node.id, label: null, directed: s.page.graphSettings.directedByDefault, weight: null, style: "solid", curve: 0.12 } },
  ], { select: { kind: "nodes", ids: [node.id] } });
}

export function groupSelection(store: Store) {
  const s = store.getState();
  if (s.selection.kind !== "nodes" || !s.selection.ids.length) return;
  const used = new Set(Object.values(s.graph.groups).map((g) => g.colour));
  const id = uuid();
  s.commit([
    { type: "addGroup", group: { id, name: "New group", colour: PALETTE.find((c) => !used.has(c)) ?? PALETTE[0], position: Object.keys(s.graph.groups).length, collapsed: false, hidden: false } },
    { type: "setNodeGroup", ids: s.selection.ids, groupId: id },
  ], { select: { kind: "group", id } });
}

/** T: pin a note to the selected node or group; with nothing selected, the Note tool places one on click. */
export function addNoteForSelection(store: Store): boolean {
  const s = store.getState();
  const sel = s.selection;
  const target = sel.kind === "nodes" && sel.ids.length === 1 ? { targetType: "node" as const, targetId: sel.ids[0], x: 30, y: -130 }
    : sel.kind === "group" ? { targetType: "group" as const, targetId: sel.id, x: 10, y: -120 } : null;
  if (!target) return false;
  const existing = Object.values(s.graph.notes).find((n) => n.targetType === target.targetType && n.targetId === target.targetId);
  if (existing) {
    s.select({ kind: "note", id: existing.id });
    return true;
  }
  const id = uuid();
  s.commit([{ type: "addNote", note: { id, text: "", colour: null, ...target } }], { select: { kind: "note", id } });
  return true;
}

export function addCanvasNote(store: Store, at: Point) {
  const id = uuid();
  store.getState().commit([{ type: "addNote", note: { id, targetType: "canvas", targetId: null, text: "", x: at.x, y: at.y, colour: null } }], { select: { kind: "note", id } });
  store.getState().setTool("select");
}

export function deleteSelection(store: Store) {
  const s = store.getState();
  const sel = s.selection;
  const op: GraphOp | null =
    sel.kind === "nodes" ? { type: "deleteNodes", ids: sel.ids }
    : sel.kind === "link" ? { type: "deleteLinks", ids: [sel.id] }
    : sel.kind === "group" ? { type: "deleteGroup", id: sel.id }
    : sel.kind === "note" ? { type: "deleteNote", id: sel.id } : null;
  if (op) s.commit([op], { select: { kind: "none" } });
}

export function nudge(store: Store, dx: number, dy: number) {
  const s = store.getState();
  if (s.selection.kind !== "nodes") return;
  const moves = s.selection.ids.map((id) => ({ id, x: s.graph.nodes[id].x + dx, y: s.graph.nodes[id].y + dy }));
  s.commit([{ type: "moveNodes", moves }], { mergeKey: `nudge:${s.selection.ids.join()}` });
}

export function matchesSearch(g: Graph, q: string): Set<string> | null {
  const query = q.trim().toLowerCase();
  if (!query) return null;
  const out = new Set<string>();
  for (const n of Object.values(g.nodes)) {
    if (`${n.label} ${n.sublabel ?? ""}`.toLowerCase().includes(query)) out.add(n.id);
  }
  for (const note of Object.values(g.notes)) {
    if (note.targetType === "node" && note.targetId && note.text.toLowerCase().includes(query)) out.add(note.targetId);
  }
  return out;
}


export function fitToScreen(store: Store) {
  const s = store.getState();
  s.setViewport(fitViewport(s.graph, s.canvasSize), true);
}

export function zoomStep(store: Store, dir: 1 | -1) {
  const s = store.getState();
  s.setViewport(zoomAround(s.viewport, s.canvasSize, stepZoom(s.viewport.zoom, dir)), true);
}

export function zoomTo(store: Store, zoom: number) {
  const s = store.getState();
  s.setViewport(zoomAround(s.viewport, s.canvasSize, zoom), true);
}
