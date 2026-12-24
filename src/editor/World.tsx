import { memo, useState, type CSSProperties } from "react";
import { initialsOf, inkOn, nodeColour, rgba } from "@/core/style";
import type { Graph, GraphLink, GraphNode, GraphNote } from "@/core/types";
import { Registry } from "./layout";
import type { Selection } from "./store";
import s from "./canvas.module.css";

/** A fill colour and the text colour that reads on it, for the CSS module. */
const fill = (colour: string) => ({ "--fill": colour, "--ink": inkOn(colour) }) as CSSProperties;

export interface WorldHandlers {
  onNodeDown(id: string, e: React.PointerEvent): void;
  onLinkDown(id: string, e: React.PointerEvent): void;
  onGroupDown(id: string, e: React.PointerEvent): void;
  onNoteDown(id: string, e: React.PointerEvent): void;
  onNoteText(id: string, text: string): void;
  /** Enter or Space on a focused node or group tag. */
  onKeySelect(sel: Selection): void;
}

interface Props extends WorldHandlers {
  graph: Graph;
  reg: Registry;
  selection: Selection;
  light: boolean;
  showWeights: boolean;
  matches: Set<string> | null;
  popDelay: Map<string, number>;
  connectLine: { x1: number; y1: number; x2: number; y2: number } | null;
}

/** Everything inside the zoomed world layer. Positions are written by `layout()`, not here. */
export const World = memo(function World(p: Props) {
  const { graph, reg, selection } = p;
  const hiddenGroups = new Set(Object.values(graph.groups).filter((g) => g.hidden).map((g) => g.id));
  const visible = (n: GraphNode | undefined) => !!n && !(n.groupId && hiddenGroups.has(n.groupId));
  const nodes = Object.values(graph.nodes).filter(visible);
  const links = Object.values(graph.links).filter((l) => visible(graph.nodes[l.sourceId]) && visible(graph.nodes[l.targetId]));
  const selNodes = new Set(selection.kind === "nodes" ? selection.ids : []);
  const hot = (l: GraphLink) => (selection.kind === "link" && selection.id === l.id) || selNodes.has(l.sourceId) || selNodes.has(l.targetId);
  const notes = Object.values(graph.notes).filter(
    (n) => n.targetType === "canvas" || (n.targetType === "node" ? visible(graph.nodes[n.targetId!]) : !hiddenGroups.has(n.targetId!)),
  );

  return (
    <>
      {Object.values(graph.groups)
        .filter((g) => !g.hidden && nodes.some((n) => n.groupId === g.id))
        .map((g) => (
          <div key={g.id} ref={Registry.el(reg.hulls, g.id)} className={s.hull} data-selected={selection.kind === "group" && selection.id === g.id}
            style={{ background: rgba(g.colour, p.light ? 0.1 : 0.06), borderColor: rgba(g.colour, 0.5), ...fill(g.colour) }}>
            <button className={s.hullTag}
              onPointerDown={(e) => p.onGroupDown(g.id, e)} onClick={(e) => e.detail === 0 && p.onKeySelect({ kind: "group", id: g.id })}>
              {g.name || "Untitled group"}
            </button>
          </div>
        ))}

      <svg className={s.links} width="1" height="1" aria-hidden="true">
        {links.map((l) => (
          <LinkView key={l.id} link={l} colour={nodeColour(graph, graph.nodes[l.sourceId])} hot={hot(l)} reg={reg} light={p.light}
            dim={!!p.matches && !(p.matches.has(l.sourceId) && p.matches.has(l.targetId))} onDown={p.onLinkDown} />
        ))}
        {notes.filter((n) => n.targetType !== "canvas").map((n) => (
          <path key={n.id} ref={Registry.part(reg.notes, n.id, "tether")} className={s.tether} />
        ))}
        {p.connectLine && <line className={s.connectLine} {...p.connectLine} />}
      </svg>

      {links.filter((l) => (hot(l) && l.label) || (p.showWeights && l.weight !== null)).map((l) => (
        <div key={l.id} ref={Registry.part(reg.links, l.id, "label")} className={s.edgeLabel} data-hot={hot(l)}
          style={fill(nodeColour(graph, graph.nodes[l.sourceId]))}>
          {hot(l) && l.label && <span>{l.label}</span>}
          {p.showWeights && l.weight !== null && <b>{l.weight}</b>}
        </div>
      ))}

      {notes.map((n) => (
        <NoteView key={n.id} note={n} reg={reg} selected={selection.kind === "note" && selection.id === n.id}
          title={noteTitle(graph, n)} onDown={p.onNoteDown} onText={p.onNoteText} onKeySelect={p.onKeySelect} />
      ))}

      {nodes.map((n) => (
        <NodeView key={n.id} node={n} colour={nodeColour(graph, n)} selected={selNodes.has(n.id)} reg={reg} light={p.light}
          dim={!!p.matches && !p.matches.has(n.id)} delay={p.popDelay.get(n.id) ?? 0} onDown={p.onNodeDown} onKeySelect={p.onKeySelect} />
      ))}
    </>
  );
});

function noteTitle(g: Graph, n: GraphNote) {
  if (n.targetType === "node") return `Note · ${g.nodes[n.targetId!]?.label ?? ""}`;
  if (n.targetType === "group") return `Note · ${g.groups[n.targetId!]?.name ?? ""}`;
  return "Note";
}

const NodeView = memo(function NodeView(p: {
  node: GraphNode; colour: string; selected: boolean; reg: Registry; light: boolean; dim: boolean; delay: number;
  onDown: (id: string, e: React.PointerEvent) => void; onKeySelect: (sel: Selection) => void;
}) {
  const { node: n, colour } = p;
  const D = n.size * 2;
  return (
    <button ref={Registry.el(p.reg.nodes, n.id)} className={s.node} data-node-id={n.id} data-dim={p.dim}
      style={{ width: D, height: D }} aria-label={`${n.label}${n.sublabel ? `, ${n.sublabel}` : ""}`} aria-pressed={p.selected}
      onPointerDown={(e) => p.onDown(n.id, e)} onClick={(e) => e.detail === 0 && p.onKeySelect({ kind: "nodes", ids: [n.id] })}>
      {p.selected && <span className={s.ring} style={{ borderColor: colour }} />}
      <span className={s.glow} data-selected={p.selected}
        style={{ animationDelay: `${p.delay}ms`, filter: `drop-shadow(0 0 ${p.selected ? 22 : 13}px ${rgba(colour, p.selected ? 0.8 : p.light ? 0.35 : 0.5)})` }}>
        <span className={s.outer} data-shape={n.shape} style={{ background: colour }} />
        <span className={s.inner} data-shape={n.shape}
          style={{ boxShadow: `inset 0 0 0 200px ${rgba(colour, 0.16)}`, color: p.light ? "var(--text)" : colour, fontSize: Math.round(n.size * 0.6) }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- portable editor code, no next/image */}
          {n.imageUrl ? <img src={n.imageUrl} alt="" draggable={false} /> : (n.initials || initialsOf(n.label))}
        </span>
      </span>
      <span className={s.label}>
        <b>{n.label}</b>
        {n.sublabel && <small>{n.sublabel}</small>}
      </span>
    </button>
  );
});

const LinkView = memo(function LinkView(p: {
  link: GraphLink; colour: string; hot: boolean; reg: Registry; light: boolean; dim: boolean;
  onDown: (id: string, e: React.PointerEvent) => void;
}) {
  const { link: l, reg } = p;
  const part = (k: "hit" | "path" | "flow" | "arrow") => Registry.part(reg.links, l.id, k);
  const width = Math.min(6, 1.4 + (l.weight && l.weight > 0 ? Math.log2(1 + l.weight) * 0.6 : 0)) + (p.hot ? 0.8 : 0);
  const stroke = rgba(p.colour, p.hot ? 0.9 : p.light ? 0.45 : 0.32);
  return (
    <g data-dim={p.dim} className={s.linkGroup}>
      <path ref={part("hit")} className={s.hit} onPointerDown={(e) => p.onDown(l.id, e)} />
      <path ref={part("path")} className={s.link} data-style={l.style} style={{ stroke, strokeWidth: width }} />
      {l.style === "flowing" && <path ref={part("flow")} className={s.flow} style={{ stroke: p.colour }} />}
      {l.directed && <polygon ref={part("arrow")} style={{ fill: rgba(p.colour, p.hot ? 0.95 : 0.6) }} />}
    </g>
  );
});

const NoteView = memo(function NoteView(p: {
  note: GraphNote; reg: Registry; selected: boolean; title: string;
  onDown: (id: string, e: React.PointerEvent) => void; onText: (id: string, text: string) => void; onKeySelect: (sel: Selection) => void;
}) {
  const [editing, setEditing] = useState(false);
  const { note: n } = p;
  return (
    <div ref={Registry.part(p.reg.notes, n.id, "card")} className={s.note} data-target={n.targetType} data-selected={p.selected}
      tabIndex={0} aria-label={`${p.title}. ${n.text || "Empty"}. Press Enter to edit.`}
      onKeyDown={(e) => { if (e.key === "Enter" && !editing) { e.preventDefault(); p.onKeySelect({ kind: "note", id: n.id }); setEditing(true); } }}
      onPointerDown={(e) => !editing && p.onDown(n.id, e)} onDoubleClick={() => setEditing(true)}>
      <div className={s.noteTitle}>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M4 4h16v11l-5 5H4Z" /></svg>
        {p.title}
      </div>
      {editing ? (
        <textarea className={s.noteEdit} defaultValue={n.text} autoFocus aria-label="Note text"
          onPointerDown={(e) => e.stopPropagation()}
          onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Escape") setEditing(false); }}
          onBlur={(e) => { setEditing(false); if (e.target.value !== n.text) p.onText(n.id, e.target.value); }} />
      ) : (
        <div className={s.noteText}>{n.text || "Double-click to write…"}</div>
      )}
    </div>
  );
});
