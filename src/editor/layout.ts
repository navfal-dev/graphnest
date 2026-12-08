// One imperative layout pass positions everything in the world layer. It runs every frame while
// nodes drift, and once after each change otherwise, so React never re-renders per frame (HANDOFF §11).
import { arrowHead, curveBetween, driftOffset, hullBox, seedOf, type Point } from "@/core/geometry";
import { HULL_PAD, HULL_PAD_BOTTOM } from "@/core/spacing";
import { zoomLevel } from "@/core/style";
import type { Graph } from "@/core/types";
import type { EditorState } from "./store";

export interface LinkEls {
  hit?: SVGPathElement | null;
  path?: SVGPathElement | null;
  flow?: SVGPathElement | null;
  arrow?: SVGPolygonElement | null;
  label?: HTMLElement | null;
}

export class Registry {
  nodes = new Map<string, HTMLElement>();
  links = new Map<string, LinkEls>();
  hulls = new Map<string, HTMLElement>();
  notes = new Map<string, { card?: HTMLElement | null; tether?: SVGPathElement | null }>();

  /** React ref callback: registers the element under `id` while it is mounted. */
  static el<E extends Element>(map: Map<string, E>, id: string) {
    return (el: E | null) => void (el ? map.set(id, el) : map.delete(id));
  }

  /** Ref callback for one part (path, label, …) of a link or note. */
  static part<P extends object>(map: Map<string, P>, id: string, key: keyof P) {
    return (el: Element | null) => {
      const entry = (map.get(id) ?? {}) as Record<string, Element | null>;
      entry[key as string] = el;
      if (Object.values(entry).some(Boolean)) map.set(id, entry as P);
      else map.delete(id);
    };
  }
}

export interface Placed extends Point {
  r: number;
}

export function positions(s: Pick<EditorState, "graph" | "live">, t: number | null): Map<string, Placed> {
  const out = new Map<string, Placed>();
  for (const n of Object.values(s.graph.nodes)) {
    // Drift keeps applying while a node is dragged, so it doesn't jump on grab or release.
    const base = s.live[n.id] ?? n;
    const off = t === null ? { x: 0, y: 0 } : driftOffset(seedOf(n.id), t);
    out.set(n.id, { x: base.x + off.x, y: base.y + off.y, r: n.size });
  }
  return out;
}

export function hullOf(graph: Graph, pos: Map<string, Placed>, groupId: string, zoom: number) {
  const level = zoomLevel(zoom);
  const members = Object.values(graph.nodes).filter((n) => n.groupId === groupId).map((n) => pos.get(n.id)!);
  return hullBox(members, level === "detail" ? HULL_PAD : 34, level === "detail" ? HULL_PAD_BOTTOM : 34);
}

/** Where a note's card sits: offset from its node, from its group's top-left, or absolute. */
export function noteAnchor(
  graph: Graph, pos: Map<string, Placed>, noteId: string, zoom: number, live: Record<string, Point> = {},
): { anchor: Point; card: Point } | null {
  const note = graph.notes[noteId];
  if (!note) return null;
  let anchor: Point = { x: 0, y: 0 };
  if (note.targetType === "node") {
    const p = note.targetId ? pos.get(note.targetId) : undefined;
    if (!p) return null;
    anchor = { x: p.x, y: p.y - p.r };
  } else if (note.targetType === "group") {
    const box = note.targetId ? hullOf(graph, pos, note.targetId, zoom) : null;
    if (!box) return null;
    anchor = { x: box.x + 44, y: box.y };
  }
  const off = live[noteId] ?? note; // `live` also holds note offsets while a note is dragged
  return { anchor, card: { x: anchor.x + off.x, y: anchor.y + off.y } };
}

export function layout(reg: Registry, s: EditorState, t: number | null) {
  const pos = positions(s, t);
  const zoom = s.viewport.zoom;
  const ls = 1 / Math.min(1, zoom);

  for (const [id, el] of reg.nodes) {
    const p = pos.get(id);
    if (p) el.style.transform = `translate(${p.x - p.r}px, ${p.y - p.r}px)`;
  }

  for (const [id, els] of reg.links) {
    const l = s.graph.links[id];
    const A = l && pos.get(l.sourceId), B = l && pos.get(l.targetId);
    if (!A || !B) continue;
    const c = curveBetween(A, B, l.curve);
    // shortcut: the tip meets a circle of the node's radius, so on hexagons and diamonds it can stop a little short of the edge; measure the shape's outline if that shows.
    const head = l.directed ? arrowHead(A, c.c, B, B.r + 1) : null;
    els.hit?.setAttribute("d", c.d);
    els.path?.setAttribute("d", head?.d ?? c.d);
    els.flow?.setAttribute("d", head?.d ?? c.d);
    if (head) els.arrow?.setAttribute("points", head.points);
    if (els.label) els.label.style.transform = `translate(${c.mid.x}px, ${c.mid.y}px) translate(-50%, -50%) scale(${ls})`;
  }

  for (const [id, el] of reg.hulls) {
    const box = hullOf(s.graph, pos, id, zoom);
    if (!box) continue;
    el.style.transform = `translate(${box.x}px, ${box.y}px)`;
    el.style.width = `${box.w}px`;
    el.style.height = `${box.h}px`;
  }

  for (const [id, els] of reg.notes) {
    const a = noteAnchor(s.graph, pos, id, zoom, s.live);
    if (!a) continue;
    if (els.card) els.card.style.transform = `translate(${a.card.x}px, ${a.card.y}px) scale(${ls})`;
    els.tether?.setAttribute("d", `M${a.anchor.x} ${a.anchor.y} L${a.card.x + 60 * ls} ${a.card.y + 30 * ls}`);
  }
}
