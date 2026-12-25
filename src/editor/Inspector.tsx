import { useId, useRef, useState } from "react";
import { initialsOf, nodeColour, rgba } from "@/core/style";
import { LINK_STYLES, NODE_SIZE, PALETTE, SHAPES, type GraphNode, type GraphNote } from "@/core/types";
import type { GraphOp } from "@/core/ops";
import { deleteSelection, groupSelection } from "./actions";
import { Backgrounds } from "./Backgrounds";
import { ColourInput } from "./ColourInput";
import { Icon } from "./Icon";
import { Message } from "./Message";
import { keys } from "./shortcuts";
import { useEditor, useEditorStore } from "./store";
import cv from "./canvas.module.css";
import ins from "./inspector.module.css";
import ui from "./ui.module.css";

/** `onClose`: set when the panel is opened and closed by hand (narrow screens). */
export function Inspector({ onClose }: { onClose?(): void }) {
  const sel = useEditor((st) => st.selection);
  const graph = useEditor((st) => st.graph);
  let body: React.ReactNode;
  if (sel.kind === "nodes" && sel.ids.length === 1 && graph.nodes[sel.ids[0]]) body = <NodePanel key={sel.ids[0]} id={sel.ids[0]} />;
  else if (sel.kind === "nodes" && sel.ids.length > 1) body = <MultiPanel count={sel.ids.length} />;
  else if (sel.kind === "link" && graph.links[sel.id]) body = <LinkPanel key={sel.id} id={sel.id} />;
  else if (sel.kind === "group" && graph.groups[sel.id]) body = <GroupPanel key={sel.id} id={sel.id} />;
  else if (sel.kind === "note" && graph.notes[sel.id]) body = <NotePanel key={sel.id} id={sel.id} />;
  else body = <PagePanel />;
  return (
    <aside className={ins.panel} aria-label="Settings">
      {onClose && <button type="button" className={`${ui.button} ${ins.close}`} onClick={onClose}>Done</button>}
      {body}
    </aside>
  );
}

function useCommit() {
  const store = useEditorStore();
  return (ops: GraphOp[], mergeKey?: string) => store.getState().commit(ops, { mergeKey });
}

// ---------- Panels ----------

function NodePanel({ id }: { id: string }) {
  const store = useEditorStore();
  const graph = useEditor((st) => st.graph);
  const commit = useCommit();
  const n = graph.nodes[id];
  const colour = nodeColour(graph, n);
  const set = (patch: Extract<GraphOp, { type: "updateNode" }>["patch"], key?: string) => commit([{ type: "updateNode", id, patch }], key);
  const links = Object.values(graph.links).filter((l) => l.sourceId === id || l.targetId === id);
  const groups = Object.values(graph.groups).sort((a, b) => a.position - b.position);

  return (
    <>
      <h2 className={ins.title}>Node settings</h2>
      <div className={ins.preview}>
        <NodePreview node={n} colour={colour} />
        <b>{n.label || "Untitled"}</b>
        {n.sublabel && <small>{n.sublabel}</small>}
      </div>

      <TextField label="Text" value={n.label} maxLength={200} onCommit={(label, k) => set({ label }, `label:${k}`)} />
      <TextField label="Sublabel" value={n.sublabel ?? ""} maxLength={200} placeholder="One line, e.g. a role or a year"
        onCommit={(v, k) => set({ sublabel: v || null }, `sublabel:${k}`)} />

      <Field label="Group">
        {(fid) => (
          <select id={fid} className={ui.select} value={n.groupId ?? ""}
            onChange={(e) => {
              if (e.target.value === "+") groupSelection(store);
              else commit([{ type: "setNodeGroup", ids: [id], groupId: e.target.value || null }]);
            }}>
            <option value="">No group</option>
            {groups.map((g) => <option key={g.id} value={g.id}>{g.name || "Untitled group"}</option>)}
            <option value="+">New group…</option>
          </select>
        )}
      </Field>

      <ColourField value={n.colour} inherited={n.groupId ? graph.groups[n.groupId]?.colour : undefined}
        onChange={(c, live) => set({ colour: c }, live ? `colour:${id}` : undefined)} />

      <fieldset className={ins.field}>
        <legend className={ui.label}>Shape</legend>
        <div className={ins.shapes}>
          {SHAPES.map((shape) => (
            <button key={shape} type="button" className={ins.shapeButton} aria-pressed={n.shape === shape} aria-label={SHAPE_NAMES[shape]}
              title={SHAPE_NAMES[shape]} onClick={() => set({ shape })}>
              <span className={`${cv.shape} ${ins.shapeIcon}`} data-shape={shape} />
            </button>
          ))}
        </div>
      </fieldset>

      <ImageField node={n} />

      <Field label={`Size · ${n.size}`}>
        {(fid) => (
          <input id={fid} type="range" className={ins.range} min={NODE_SIZE.min} max={NODE_SIZE.max} value={n.size}
            onChange={(e) => set({ size: Number(e.target.value) }, `size:${id}`)} />
        )}
      </Field>

      <AttachedNote targetType="node" targetId={id} label="Note beside this node" offset={{ x: 30, y: -130 }} />

      <section className={ins.field}>
        <span className={ui.label}>Connected to · {links.length}</span>
        {links.length === 0 && <p className={ins.hint}>Use Connect (C) and drag to another node, or press Tab in Connect mode.</p>}
        <ul className={ins.list}>
          {links.map((l) => {
            const otherId = l.sourceId === id ? l.targetId : l.sourceId;
            const other = graph.nodes[otherId];
            if (!other) return null;
            const arrow = !l.directed ? "—" : l.sourceId === id ? "→" : "←";
            return (
              <li key={l.id}>
                <button type="button" className={ins.listButton} onClick={() => store.getState().select({ kind: "nodes", ids: [otherId] })}>
                  <span className={ins.dot} style={{ background: nodeColour(graph, other) }} />
                  <span className={ins.grow}>{other.label || "Untitled"}</span>
                  <small>{arrow} {l.label}</small>
                </button>
                <button type="button" className={ui.iconButton} aria-label={`Edit link to ${other.label || "untitled node"}`} title="Edit link"
                  onClick={() => store.getState().select({ kind: "link", id: l.id })}>
                  <Icon name="link" size={16} />
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <button type="button" className={`${ui.button} ${ui.danger} ${ins.delete}`} onClick={() => deleteSelection(store)}>
        <Icon name="trash" size={16} /> Delete node
      </button>
    </>
  );
}

function LinkPanel({ id }: { id: string }) {
  const store = useEditorStore();
  const graph = useEditor((st) => st.graph);
  const commit = useCommit();
  const l = graph.links[id];
  const a = graph.nodes[l.sourceId], b = graph.nodes[l.targetId];
  const set = (patch: Extract<GraphOp, { type: "updateLink" }>["patch"], key?: string) => commit([{ type: "updateLink", id, patch }], key);

  return (
    <>
      <h2 className={ins.title}>Link settings</h2>
      <p className={ins.ends}>
        <b>{a?.label || "Untitled"}</b> <span aria-label={l.directed ? "to" : "and"}>{l.directed ? "→" : "—"}</span> <b>{b?.label || "Untitled"}</b>
      </p>
      <TextField label="Label" value={l.label ?? ""} maxLength={120} placeholder="e.g. invested in" onCommit={(v, k) => set({ label: v || null }, `label:${k}`)} />

      <div className={`${ins.field} ${ins.row}`}>
        <label className={ins.check}>
          <input type="checkbox" checked={l.directed} onChange={(e) => set({ directed: e.target.checked })} /> Directed
        </label>
        <button type="button" className={ui.button} onClick={() => set({ sourceId: l.targetId, targetId: l.sourceId })}>
          <Icon name="swap" size={16} /> Reverse
        </button>
      </div>

      <Field label="Weight">
        {(fid) => (
          <div className={ins.row}>
            <NumberInput id={fid} value={l.weight} onCommit={(weight) => set({ weight }, `weight:${id}`)} />
            <button type="button" className={ui.button} disabled={l.weight === null} onClick={() => set({ weight: null })}>Clear</button>
          </div>
        )}
      </Field>

      <fieldset className={ins.field}>
        <legend className={ui.label}>Style</legend>
        <div className={ins.segmented}>
          {LINK_STYLES.map((style) => (
            <button key={style} type="button" aria-pressed={l.style === style} onClick={() => set({ style })}>
              {style[0].toUpperCase() + style.slice(1)}
            </button>
          ))}
        </div>
      </fieldset>

      <button type="button" className={`${ui.button} ${ui.danger} ${ins.delete}`} onClick={() => deleteSelection(store)}>
        <Icon name="trash" size={16} /> Delete link
      </button>
    </>
  );
}

function GroupPanel({ id }: { id: string }) {
  const store = useEditorStore();
  const graph = useEditor((st) => st.graph);
  const commit = useCommit();
  const g = graph.groups[id];
  const set = (patch: Extract<GraphOp, { type: "updateGroup" }>["patch"], key?: string) => commit([{ type: "updateGroup", id, patch }], key);
  const members = Object.values(graph.nodes).filter((n) => n.groupId === id);

  return (
    <>
      <h2 className={ins.title}>Group settings</h2>
      <TextField label="Name" value={g.name} maxLength={120} onCommit={(name, k) => set({ name }, `name:${k}`)} />
      <ColourField value={g.colour} onChange={(c, live) => c && set({ colour: c }, live ? `colour:${id}` : undefined)} />
      <section className={ins.field}>
        <span className={ui.label}>Members · {members.length}</span>
        <ul className={ins.list}>
          {members.map((n) => (
            <li key={n.id}>
              <button type="button" className={ins.listButton} onClick={() => store.getState().select({ kind: "nodes", ids: [n.id] })}>
                <span className={ins.dot} style={{ background: nodeColour(graph, n) }} />
                <span className={ins.grow}>{n.label || "Untitled"}</span>
                {n.sublabel && <small>{n.sublabel}</small>}
              </button>
            </li>
          ))}
        </ul>
      </section>
      <AttachedNote targetType="group" targetId={id} label="Group note" offset={{ x: 10, y: -120 }} />
      <button type="button" className={`${ui.button} ${ui.danger} ${ins.delete}`} onClick={() => deleteSelection(store)}>
        <Icon name="trash" size={16} /> Ungroup
      </button>
      <p className={ins.hint}>Ungrouping keeps the nodes on the page.</p>
    </>
  );
}

function NotePanel({ id }: { id: string }) {
  const store = useEditorStore();
  const graph = useEditor((st) => st.graph);
  const commit = useCommit();
  const note = graph.notes[id];
  const target = note.targetType === "node" ? graph.nodes[note.targetId!]?.label
    : note.targetType === "group" ? graph.groups[note.targetId!]?.name : null;
  return (
    <>
      <h2 className={ins.title}>Note</h2>
      <p className={ins.hint}>{target ? `Pinned to “${target}”` : "On the canvas"}. Drag the card to move it.</p>
      <TextField multiline label="Text" value={note.text} maxLength={4000}
        onCommit={(text, k) => commit([{ type: "updateNote", id, patch: { text } }], `note:${k}`)} />
      <button type="button" className={`${ui.button} ${ui.danger} ${ins.delete}`} onClick={() => deleteSelection(store)}>
        <Icon name="trash" size={16} /> Delete note
      </button>
    </>
  );
}

function MultiPanel({ count }: { count: number }) {
  const store = useEditorStore();
  return (
    <>
      <h2 className={ins.title}>{count} nodes selected</h2>
      <p className={ins.hint}>Drag any of them to move them together. Arrow keys nudge, Shift+arrow nudges further.</p>
      <div className={ins.row}>
        <button type="button" className={ui.button} onClick={() => groupSelection(store)}><Icon name="group" size={16} /> Group (G)</button>
        <button type="button" className={`${ui.button} ${ui.danger}`} onClick={() => deleteSelection(store)}><Icon name="trash" size={16} /> Delete</button>
      </div>
    </>
  );
}

function PagePanel() {
  const store = useEditorStore();
  const gs = useEditor((st) => st.page.graphSettings);
  const toggle = (key: keyof typeof gs) => store.getState().updatePage({ graphSettings: { ...gs, [key]: !gs[key] } });
  return (
    <>
      <p className={ins.empty}>Select a node on the canvas to edit it.</p>
      <h2 className={ins.title}>Page settings</h2>
      <label className={ins.check}>
        <input type="checkbox" checked={gs.drift} onChange={() => toggle("drift")} /> Nodes drift gently
      </label>
      <label className={ins.check}>
        <input type="checkbox" checked={gs.directedByDefault} onChange={() => toggle("directedByDefault")} /> New links are directed
      </label>
      <label className={ins.check}>
        <input type="checkbox" checked={gs.showWeights} onChange={() => toggle("showWeights")} /> Show link weights
      </label>
      <div className={ins.field}>
        <span className={ui.label}>Background</span>
        <Backgrounds />
      </div>
      <section className={ins.shortcuts}>
        <h2 className={ins.title}>Shortcuts</h2>
        <dl className={ins.keys}>
          {SHORTCUTS.map(([k, v]) => (
            <div key={k}><dt>{keys(k)}</dt><dd>{v}</dd></div>
          ))}
        </dl>
      </section>
    </>
  );
}

const SHORTCUTS = [
  ["V N C", "Select, add node, connect"],
  ["G / T", "Group selection, add note"],
  ["Double-click", "Add a node"],
  ["Shift+drag", "Box select"],
  ["Scroll", "Pan, also Space+drag"],
  ["Ctrl+scroll", "Zoom, or pinch"],
  ["Shift+1", "Zoom to fit"],
  ["⌘Z", "Undo"],
  ["⌘⇧Z", "Redo"],
  ["⌘K", "Search"],
];

const SHAPE_NAMES = { circle: "Circle", rounded: "Rounded square", hexagon: "Hexagon", diamond: "Diamond" } as const;

// ---------- Fields ----------

function Field({ label, children }: { label: string; children: (id: string) => React.ReactNode }) {
  const id = useId();
  return (
    <div className={ins.field}>
      <label htmlFor={id} className={ui.label}>{label}</label>
      {children(id)}
    </div>
  );
}

/** Commits as you type. Each focus starts a new undo step, so one edit session undoes at once. */
function TextField(p: { label: string; value: string; maxLength: number; placeholder?: string; multiline?: boolean; onCommit(v: string, session: string): void; onBlur?(): void }) {
  const session = useRef("");
  return (
    <Field label={p.label}>
      {(id) => {
        const props = {
          id,
          value: p.value,
          maxLength: p.maxLength,
          placeholder: p.placeholder,
          onFocus: () => (session.current = crypto.randomUUID()),
          onBlur: p.onBlur,
          onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => p.onCommit(e.target.value, session.current),
        };
        return p.multiline ? <textarea className={ui.textarea} {...props} /> : <input className={ui.input} {...props} />;
      }}
    </Field>
  );
}

/** Keeps what's typed (e.g. "1." or "-") while focused; commits whenever it parses. */
function NumberInput({ id, value, onCommit }: { id: string; value: number | null; onCommit(v: number | null): void }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input id={id} className={ui.input} inputMode="decimal" placeholder="None" value={draft ?? (value === null ? "" : String(value))}
      onFocus={() => setDraft(value === null ? "" : String(value))} onBlur={() => setDraft(null)}
      onChange={(e) => {
        const v = e.target.value;
        setDraft(v);
        const n = Number(v);
        if (v.trim() === "") onCommit(null);
        else if (Number.isFinite(n)) onCommit(n);
      }} />
  );
}

function ColourField({ value, inherited, onChange }: { value: string | null; inherited?: string; onChange(c: string | null, live?: boolean): void }) {
  const store = useEditorStore();
  const custom = useEditor((st) => st.prefs.customColours);
  const same = (a: string | null, b: string) => a?.toLowerCase() === b.toLowerCase();
  const save = (c: string) => {
    if (PALETTE.some((p) => same(c, p))) return;
    const st = store.getState();
    st.updatePrefs({ customColours: [...st.prefs.customColours.filter((x) => !same(x, c)), c].slice(-12) });
  };
  return (
    <fieldset className={ins.field}>
      <legend className={ui.label}>Colour</legend>
      <div className={ins.swatches}>
        {inherited && (
          <button type="button" className={ins.swatch} data-inherit aria-pressed={value === null} aria-label="Use the group's colour"
            title="Use the group's colour" style={{ background: inherited }} onClick={() => onChange(null)} />
        )}
        {[...PALETTE, ...custom].map((c, i) => (
          <button key={`${i}${c}`} type="button" className={ins.swatch} aria-pressed={same(value, c)} aria-label={c} title={c}
            style={{ background: c }} onClick={() => onChange(c)} />
        ))}
        <label className={`${ins.swatch} ${ins.addSwatch}`} title="Custom colour">
          <Icon name="plus" size={14} />
          <ColourInput label="Pick a custom colour" value={value ?? inherited ?? "#60A5FA"} onLive={(c) => onChange(c, true)} onCommit={save} />
        </label>
      </div>
      {custom.length > 0 && (
        <button type="button" className={ins.textButton} onClick={() => store.getState().updatePrefs({ customColours: [] })}>Clear saved colours</button>
      )}
    </fieldset>
  );
}

function ImageField({ node }: { node: GraphNode }) {
  const ds = useEditor((st) => st.ds);
  const commit = useCommit();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const setImage = (imageUrl: string | null) => commit([{ type: "updateNode", id: node.id, patch: { imageUrl } }]);

  const upload = async (file: File) => {
    setError(null);
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) return setError("Use a PNG, JPG or WebP image.");
    if (file.size > 4 * 1024 * 1024) return setError("Images can be up to 4 MB.");
    setBusy(true);
    try {
      setImage((await ds.uploadImage(file)).url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={ins.field}>
      <span className={ui.label}>Image</span>
      <div className={ins.row}>
        <label className={`${ui.button} ${ins.fileButton}`}>
          {busy ? <span className={ui.spinner} aria-hidden="true" /> : <Icon name="image" size={16} />} {busy ? "Uploading…" : node.imageUrl ? "Replace" : "Upload"}
          <input type="file" accept="image/png,image/jpeg,image/webp" className="visually-hidden" disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void upload(file);
            }} />
        </label>
        {node.imageUrl && <button type="button" className={ui.button} onClick={() => setImage(null)}>Remove</button>}
      </div>
      <p className={ins.hint}>PNG, JPG or WebP, up to 4 MB. Without an image the node shows initials.</p>
      {error && <p className={ins.error} role="alert"><Message text={error} /></p>}
    </div>
  );
}

/** A textarea for the note pinned to a node or group: typing creates it, emptying it removes it on blur. */
function AttachedNote({ targetType, targetId, label, offset }: { targetType: "node" | "group"; targetId: string; label: string; offset: { x: number; y: number } }) {
  const graph = useEditor((st) => st.graph);
  const commit = useCommit();
  const note: GraphNote | undefined = Object.values(graph.notes).find((n) => n.targetType === targetType && n.targetId === targetId);
  return (
    <TextField multiline label={label} value={note?.text ?? ""} maxLength={4000} placeholder="Context, sources, open questions…"
      onCommit={(text, k) => {
        if (note) commit([{ type: "updateNote", id: note.id, patch: { text } }], `note:${k}`);
        else if (text) commit([{ type: "addNote", note: { id: crypto.randomUUID(), targetType, targetId, text, colour: null, ...offset } }], `note:${k}`);
      }}
      onBlur={() => note && !note.text.trim() && commit([{ type: "deleteNote", id: note.id }])} />
  );
}

function NodePreview({ node, colour }: { node: GraphNode; colour: string }) {
  return (
    // The glow sits on a wrapper: clip-path on the shape would cut it off.
    <span className={ins.previewGlow} style={{ filter: `drop-shadow(0 0 12px ${rgba(colour, 0.45)})` }}>
      <span className={`${cv.shape} ${ins.previewOuter}`} data-shape={node.shape} style={{ background: colour }} />
      <span className={`${cv.shape} ${ins.previewInner}`} data-shape={node.shape} style={{ color: colour, boxShadow: `inset 0 0 0 200px ${rgba(colour, 0.16)}` }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- portable editor code, no next/image */}
        {node.imageUrl ? <img src={node.imageUrl} alt="" /> : node.initials || initialsOf(node.label)}
      </span>
    </span>
  );
}
