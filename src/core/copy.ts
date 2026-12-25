import type { GraphOp } from "./ops";
import type { Graph } from "./types";

/** The ops that rebuild `graph` on an empty page, with a new id for everything. */
export function copyOps(graph: Graph): GraphOp[] {
  const ids = new Map<string, string>();
  for (const part of [graph.groups, graph.nodes, graph.links, graph.notes]) for (const id of Object.keys(part)) ids.set(id, crypto.randomUUID());
  const re = (id: string) => ids.get(id)!;
  const reOrNull = (id: string | null) => (id && ids.get(id)) || null;
  return [
    ...Object.values(graph.groups).map((g): GraphOp => ({ type: "addGroup", group: { ...g, id: re(g.id) } })),
    ...Object.values(graph.nodes).map((n): GraphOp => ({ type: "addNode", node: { ...n, id: re(n.id), groupId: reOrNull(n.groupId) } })),
    ...Object.values(graph.links).map((l): GraphOp => ({ type: "addLink", link: { ...l, id: re(l.id), sourceId: re(l.sourceId), targetId: re(l.targetId) } })),
    ...Object.values(graph.notes).map((n): GraphOp => ({ type: "addNote", note: { ...n, id: re(n.id), targetId: reOrNull(n.targetId) } })),
  ];
}
