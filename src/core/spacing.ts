// Groups never overlap. When an edit changes a group's outline, the groups it now crowds move away.
import { hullBox, type Box } from "./geometry";
import type { GraphOp } from "./ops";
import type { Graph } from "./types";

/** A group outline's padding around its nodes (detail zoom, the largest); extra at the bottom for labels. */
export const HULL_PAD = 52;
export const HULL_PAD_BOTTOM = 78;
/** Empty space kept between any two group outlines, in world units. */
export const GROUP_GAP = 120;

/** Groups whose outline these ops change: they stay where the user put them. Null when no outline changed. */
export function groupsShapedBy(g: Graph, ops: GraphOp[]): Set<string> | null {
  const pinned = new Set<string>();
  let changed = false;
  const add = (id: string | null | undefined) => {
    changed = true;
    if (id) pinned.add(id);
  };
  for (const op of ops) {
    if (op.type === "moveNodes") op.moves.forEach((m) => add(g.nodes[m.id]?.groupId));
    else if (op.type === "addNode") add(op.node.groupId);
    else if (op.type === "setNodeGroup") add(op.groupId);
    else if (op.type === "addGroup") add(op.group.id);
    else if (op.type === "updateNode" && op.patch.size !== undefined) add(g.nodes[op.id]?.groupId);
    else if (op.type === "updateGroup" && op.patch.hidden === false) add(op.id);
  }
  return changed ? pinned : null;
}

/**
 * Pushes overlapping group outlines apart until every pair is at least `gap` apart, moving whole groups.
 * Pinned groups never move; a pair that is pinned on both sides is left as it is.
 */
export function separateGroups(g: Graph, pinned: Set<string>, gap = GROUP_GAP): GraphOp | null {
  const boxes = new Map<string, Box>();
  for (const group of Object.values(g.groups)) {
    if (group.hidden) continue;
    const members = Object.values(g.nodes).filter((n) => n.groupId === group.id).map((n) => ({ x: n.x, y: n.y, r: n.size }));
    const box = hullBox(members, HULL_PAD, HULL_PAD_BOTTOM);
    if (box) boxes.set(group.id, box);
  }

  const ids = [...boxes.keys()];
  const off = new Map(ids.map((id) => [id, { x: 0, y: 0 }]));
  const at = (id: string) => {
    const b = boxes.get(id)!, o = off.get(id)!;
    return { x: b.x + o.x, y: b.y + o.y, w: b.w, h: b.h };
  };
  const shift = (id: string, horizontal: boolean, by: number) => {
    const o = off.get(id)!;
    if (horizontal) o.x += by;
    else o.y += by;
  };

  // shortcut: pairwise passes are O(groups²); fine for tens of groups per page, use a spatial index beyond that.
  for (let pass = 0; pass < 100; pass++) {
    let moved = false;
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const a = ids[i], b = ids[j];
        const pa = pinned.has(a), pb = pinned.has(b);
        if (pa && pb) continue;
        const A = at(a), B = at(b);
        const ox = Math.min(A.x + A.w, B.x + B.w) - Math.max(A.x, B.x) + gap;
        const oy = Math.min(A.y + A.h, B.y + B.h) - Math.max(A.y, B.y) + gap;
        if (ox <= 1 || oy <= 1) continue;
        // Move along the axis that needs the shorter push, away from each other.
        const horizontal = ox < oy;
        const dir = Math.sign(horizontal ? B.x + B.w / 2 - (A.x + A.w / 2) : B.y + B.h / 2 - (A.y + A.h / 2)) || 1;
        const amount = Math.ceil(horizontal ? ox : oy);
        const shareA = pa ? 0 : pb ? 1 : 0.5;
        shift(a, horizontal, -dir * amount * shareA);
        shift(b, horizontal, dir * amount * (1 - shareA));
        moved = true;
      }
    }
    if (!moved) break;
  }

  const moves = Object.values(g.nodes)
    .filter((n) => n.groupId && off.has(n.groupId) && (off.get(n.groupId)!.x || off.get(n.groupId)!.y))
    .map((n) => ({ id: n.id, x: Math.round(n.x + off.get(n.groupId!)!.x), y: Math.round(n.y + off.get(n.groupId!)!.y) }));
  return moves.length ? { type: "moveNodes", moves } : null;
}
