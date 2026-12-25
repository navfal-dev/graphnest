// One imperative layout pass positions everything in the world layer. It runs every frame while
// nodes drift, and once after each change otherwise, so React never re-renders per frame (HANDOFF §11).
import { arrowHead, curveBetween, driftOffset, hullBox, placeLabels, quadAt, seedOf, type Box, type Point } from "@/core/geometry";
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
  /** Where link labels sit, with the graph, drag and zoom that was worked out for. */
  labelSpots: { for: unknown[]; at: Map<string, number> } | null = null;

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

const HULL_BORDER = 1.5, HULL_RADIUS = 20; // match .hull

// A label's unscaled size changes only with its text or the zoom level's font size, so measure it once per pair.
const tagSizes = new WeakMap<HTMLElement, { key: string; w: number; h: number }>();
function tagSize(tag: HTMLElement, level: string) {
  const key = `${level}|${tag.textContent}`;
  let m = tagSizes.get(tag);
  if (m?.key !== key) tagSizes.set(tag, (m = { key, w: tag.offsetWidth, h: tag.offsetHeight }));
  return m;
}

// Along a link, from 0 to 1: its middle first, then further out on both sides.
const LABEL_SPOTS = [0.5, 0.55, 0.45, 0.6, 0.4, 0.65, 0.35, 0.7, 0.3, 0.75, 0.25];
const LABEL_TOP = 8; // matches .label
const LABEL_GAP = 6; // nodes drift, so keep some distance

/**
 * Where each link's label sits: the spot nearest the middle that covers no node, node text or other link label.
 * shortcut: a link too short for its label has no such spot, so the label can cover the node's text; try spots beside the link if that shows.
 */
function linkLabelSpots(reg: Registry, s: EditorState, ls: number): Map<string, number> {
  const pos = positions(s, null); // resting positions, so a label doesn't hop between spots while nodes drift
  const level = zoomLevel(s.viewport.zoom);
  const taken: Box[] = [];
  for (const [id, el] of reg.nodes) {
    const p = pos.get(id);
    if (!p) continue;
    taken.push({ x: p.x - p.r, y: p.y - p.r, w: p.r * 2, h: p.r * 2 });
    if (level !== "detail" && el.ariaPressed !== "true") continue; // its text isn't showing
    const { w, h } = tagSize(el.lastElementChild as HTMLElement, level);
    taken.push({ x: p.x - (w * ls) / 2 - LABEL_GAP, y: p.y + p.r + LABEL_TOP - LABEL_GAP, w: w * ls + LABEL_GAP * 2, h: h * ls + LABEL_GAP * 2 });
  }
  const ids: string[] = [], spots: Box[][] = [];
  for (const [id, { label }] of reg.links) {
    const l = s.graph.links[id];
    const A = l && pos.get(l.sourceId), B = l && pos.get(l.targetId);
    if (!label || !A || !B) continue;
    const { c } = curveBetween(A, B, l.curve);
    const size = tagSize(label, level), w = size.w * ls, h = size.h * ls;
    ids.push(id);
    spots.push(LABEL_SPOTS.map((at) => {
      const m = quadAt(A, c, B, at);
      return { x: m.x - w / 2, y: m.y - h / 2, w, h };
    }));
  }
  return new Map(placeLabels(spots, taken).map((i, k) => [ids[k], LABEL_SPOTS[i ?? 0]]));
}

/** `rendered`: React has just updated the elements, so link labels may be new or have a new size. */
export function layout(reg: Registry, s: EditorState, t: number | null, rendered = false) {
  const pos = positions(s, t);
  const zoom = s.viewport.zoom;
  const ls = 1 / Math.min(1, zoom);
  const from = [s.graph, s.live, zoom];
  if (rendered || !reg.labelSpots || from.some((v, i) => v !== reg.labelSpots!.for[i])) {
    reg.labelSpots = { for: from, at: linkLabelSpots(reg, s, ls) };
  }
  const labelAt = reg.labelSpots.at;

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
    if (!els.label) continue;
    const m = quadAt(A, c.c, B, labelAt.get(id) ?? 0.5);
    els.label.style.transform = `translate(${m.x}px, ${m.y}px) translate(-50%, -50%) scale(${ls})`;
  }

  const tags: { id: string; el: HTMLElement; tag: HTMLElement; spots: Box[]; dy: number[] }[] = [];
  for (const [id, el] of reg.hulls) {
    const box = hullOf(s.graph, pos, id, zoom);
    if (!box) continue;
    el.style.transform = `translate(${box.x}px, ${box.y}px)`;
    el.style.width = `${box.w}px`;
    el.style.height = `${box.h}px`;
    const tag = el.firstElementChild as HTMLElement | null;
    if (!tag) continue;
    // Tags keep their screen size (scaled by ls), so at low zoom they can cover nodes and other tags.
    // Spots: a folder tab joined to the hull's top edge, else to its bottom edge, covering the border.
    const { w, h } = tagSize(tag, zoomLevel(zoom));
    const dy = [HULL_BORDER - h * ls, box.h - HULL_BORDER];
    el.dataset.full = String(w * ls + HULL_RADIUS > box.w); // the tab reaches the hull's other corner
    tags.push({ id, el, tag, dy, spots: dy.map((y) => ({ x: box.x, y: box.y + y, w: (w + 8) * ls, h: h * ls })) }); // +8: the tab's curved foot
  }
  const sel = s.selection.kind === "group" ? s.selection.id : null;
  const size = new Map<string, number>();
  const nodeBoxes: Box[] = [];
  for (const n of Object.values(s.graph.nodes)) {
    if (n.groupId && s.graph.groups[n.groupId]?.hidden) continue;
    if (n.groupId) size.set(n.groupId, (size.get(n.groupId) ?? 0) + 1);
    const p = pos.get(n.id)!;
    nodeBoxes.push({ x: p.x - p.r, y: p.y - p.r, w: p.r * 2, h: p.r * 2 });
  }
  const rank = (id: string) => [+(id === sel), size.get(id) ?? 0, -(s.graph.groups[id]?.position ?? 0)];
  tags.sort((a, b) => {
    const ra = rank(a.id), rb = rank(b.id);
    return rb[0] - ra[0] || rb[1] - ra[1] || rb[2] - ra[2];
  });
  placeLabels(tags.map((t) => t.spots), nodeBoxes).forEach((i, k) => {
    const { el, tag, dy } = tags[k];
    el.dataset.tab = i === null ? "none" : i ? "bottom" : "top";
    if (i !== null) tag.style.transform = `translate(0, ${dy[i]}px) scale(${ls})`;
  });

  for (const [id, els] of reg.notes) {
    const a = noteAnchor(s.graph, pos, id, zoom, s.live);
    if (!a) continue;
    if (els.card) els.card.style.transform = `translate(${a.card.x}px, ${a.card.y}px) scale(${ls})`;
    // At compact zoom the card is a pin (see canvas.module.css), so aim at its middle instead.
    const [ex, ey] = zoomLevel(zoom) === "compact" ? [13, 13] : [60, 30];
    els.tether?.setAttribute("d", `M${a.anchor.x} ${a.anchor.y} L${a.card.x + ex * ls} ${a.card.y + ey * ls}`);
  }
}
