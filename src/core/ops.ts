import type { Graph, GraphGroup, GraphLink, GraphNode, GraphNote } from "./types";

type Patch<T> = Partial<Omit<T, "id">>;

export type GraphOp =
  | { type: "addNode"; node: GraphNode }
  | { type: "updateNode"; id: string; patch: Patch<Omit<GraphNode, "groupId" | "x" | "y">> }
  | { type: "moveNodes"; moves: { id: string; x: number; y: number }[] }
  | { type: "deleteNodes"; ids: string[] }
  | { type: "addLink"; link: GraphLink }
  | { type: "updateLink"; id: string; patch: Patch<GraphLink> }
  | { type: "deleteLinks"; ids: string[] }
  | { type: "addGroup"; group: GraphGroup }
  | { type: "updateGroup"; id: string; patch: Patch<GraphGroup> }
  | { type: "deleteGroup"; id: string }
  | { type: "setNodeGroup"; ids: string[]; groupId: string | null }
  | { type: "addNote"; note: GraphNote }
  | { type: "updateNote"; id: string; patch: Patch<Omit<GraphNote, "targetType" | "targetId">> }
  | { type: "deleteNote"; id: string };

export interface ApplyResult {
  graph: Graph;
  /** The ops that actually changed something (invalid ones are dropped). */
  applied: GraphOp[];
  /** Ops that undo `applied`, in the order they must run. */
  inverse: GraphOp[];
}

const without = <T>(rec: Record<string, T>, ids: Iterable<string>) => {
  const out = { ...rec };
  for (const id of ids) delete out[id];
  return out;
};

const oldValues = <T extends object>(current: T, patch: object) =>
  Object.fromEntries(Object.keys(patch).map((k) => [k, current[k as keyof T]])) as Partial<T>;

/** Applies one op. Ops that point at missing things are no-ops, so a stale op never corrupts the graph. */
export function applyOp(g: Graph, op: GraphOp): { graph: Graph; inverse: GraphOp[] } | null {
  switch (op.type) {
    case "addNode": {
      if (g.nodes[op.node.id] || (op.node.groupId && !g.groups[op.node.groupId])) return null;
      return { graph: { ...g, nodes: { ...g.nodes, [op.node.id]: op.node } }, inverse: [{ type: "deleteNodes", ids: [op.node.id] }] };
    }
    case "updateNode": {
      const n = g.nodes[op.id];
      if (!n) return null;
      return {
        graph: { ...g, nodes: { ...g.nodes, [op.id]: { ...n, ...op.patch } } },
        inverse: [{ type: "updateNode", id: op.id, patch: oldValues(n, op.patch) }],
      };
    }
    case "moveNodes": {
      const moves = op.moves.filter((m) => g.nodes[m.id]);
      if (!moves.length) return null;
      const nodes = { ...g.nodes };
      for (const m of moves) nodes[m.id] = { ...nodes[m.id], x: m.x, y: m.y };
      return {
        graph: { ...g, nodes },
        inverse: [{ type: "moveNodes", moves: moves.map((m) => ({ id: m.id, x: g.nodes[m.id].x, y: g.nodes[m.id].y })) }],
      };
    }
    case "deleteNodes": {
      const ids = new Set(op.ids.filter((id) => g.nodes[id]));
      if (!ids.size) return null;
      const links = Object.values(g.links).filter((l) => ids.has(l.sourceId) || ids.has(l.targetId));
      const notes = Object.values(g.notes).filter((n) => n.targetType === "node" && n.targetId && ids.has(n.targetId));
      return {
        graph: {
          ...g,
          nodes: without(g.nodes, ids),
          links: without(g.links, links.map((l) => l.id)),
          notes: without(g.notes, notes.map((n) => n.id)),
        },
        inverse: [
          ...[...ids].map((id): GraphOp => ({ type: "addNode", node: g.nodes[id] })),
          ...links.map((link): GraphOp => ({ type: "addLink", link })),
          ...notes.map((note): GraphOp => ({ type: "addNote", note })),
        ],
      };
    }
    case "addLink": {
      const { link } = op;
      if (g.links[link.id] || !g.nodes[link.sourceId] || !g.nodes[link.targetId] || link.sourceId === link.targetId) return null;
      return { graph: { ...g, links: { ...g.links, [link.id]: link } }, inverse: [{ type: "deleteLinks", ids: [link.id] }] };
    }
    case "updateLink": {
      const l = g.links[op.id];
      if (!l) return null;
      const next = { ...l, ...op.patch };
      if (!g.nodes[next.sourceId] || !g.nodes[next.targetId] || next.sourceId === next.targetId) return null;
      return {
        graph: { ...g, links: { ...g.links, [op.id]: next } },
        inverse: [{ type: "updateLink", id: op.id, patch: oldValues(l, op.patch) }],
      };
    }
    case "deleteLinks": {
      const ids = op.ids.filter((id) => g.links[id]);
      if (!ids.length) return null;
      return { graph: { ...g, links: without(g.links, ids) }, inverse: ids.map((id): GraphOp => ({ type: "addLink", link: g.links[id] })) };
    }
    case "addGroup": {
      if (g.groups[op.group.id]) return null;
      return { graph: { ...g, groups: { ...g.groups, [op.group.id]: op.group } }, inverse: [{ type: "deleteGroup", id: op.group.id }] };
    }
    case "updateGroup": {
      const gr = g.groups[op.id];
      if (!gr) return null;
      return {
        graph: { ...g, groups: { ...g.groups, [op.id]: { ...gr, ...op.patch } } },
        inverse: [{ type: "updateGroup", id: op.id, patch: oldValues(gr, op.patch) }],
      };
    }
    case "deleteGroup": {
      const gr = g.groups[op.id];
      if (!gr) return null;
      const members = Object.values(g.nodes).filter((n) => n.groupId === op.id).map((n) => n.id);
      const notes = Object.values(g.notes).filter((n) => n.targetType === "group" && n.targetId === op.id);
      const nodes = { ...g.nodes };
      for (const id of members) nodes[id] = { ...nodes[id], groupId: null };
      return {
        graph: { ...g, nodes, groups: without(g.groups, [op.id]), notes: without(g.notes, notes.map((n) => n.id)) },
        inverse: [
          { type: "addGroup", group: gr },
          ...(members.length ? [{ type: "setNodeGroup", ids: members, groupId: op.id } as GraphOp] : []),
          ...notes.map((note): GraphOp => ({ type: "addNote", note })),
        ],
      };
    }
    case "setNodeGroup": {
      if (op.groupId && !g.groups[op.groupId]) return null;
      const ids = op.ids.filter((id) => g.nodes[id] && g.nodes[id].groupId !== op.groupId);
      if (!ids.length) return null;
      const byOld = new Map<string | null, string[]>();
      const nodes = { ...g.nodes };
      for (const id of ids) {
        const old = nodes[id].groupId;
        byOld.set(old, [...(byOld.get(old) ?? []), id]);
        nodes[id] = { ...nodes[id], groupId: op.groupId };
      }
      return {
        graph: { ...g, nodes },
        inverse: [...byOld].map(([groupId, ids]): GraphOp => ({ type: "setNodeGroup", ids, groupId })),
      };
    }
    case "addNote": {
      const { note } = op;
      if (g.notes[note.id]) return null;
      if (note.targetType === "node" && !(note.targetId && g.nodes[note.targetId])) return null;
      if (note.targetType === "group" && !(note.targetId && g.groups[note.targetId])) return null;
      return { graph: { ...g, notes: { ...g.notes, [note.id]: note } }, inverse: [{ type: "deleteNote", id: note.id }] };
    }
    case "updateNote": {
      const n = g.notes[op.id];
      if (!n) return null;
      return {
        graph: { ...g, notes: { ...g.notes, [op.id]: { ...n, ...op.patch } } },
        inverse: [{ type: "updateNote", id: op.id, patch: oldValues(n, op.patch) }],
      };
    }
    case "deleteNote": {
      const n = g.notes[op.id];
      if (!n) return null;
      return { graph: { ...g, notes: without(g.notes, [op.id]) }, inverse: [{ type: "addNote", note: n }] };
    }
  }
}

export function applyOps(graph: Graph, ops: GraphOp[]): ApplyResult {
  const applied: GraphOp[] = [];
  let inverse: GraphOp[] = [];
  for (const op of ops) {
    if ("patch" in op && !Object.keys(op.patch).length) continue; // changes nothing, and SQL has no empty update
    const r = applyOp(graph, op);
    if (!r) continue;
    graph = r.graph;
    applied.push(op);
    inverse = [...r.inverse, ...inverse]; // undo runs last-applied first
  }
  return { graph, applied, inverse };
}
