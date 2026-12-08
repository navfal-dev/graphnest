import { backgroundColour } from "@/core/style";
import type { Background } from "@/core/types";
import type { Project } from "@/data-source/types";
import { ColourInput } from "./ColourInput";
import { addNoteForSelection, deleteSelection, groupSelection } from "./actions";
import { Icon, type IconName } from "./Icon";
import { NavLink, type Nav } from "./nav";
import { useEditor, useEditorStore, type Tool } from "./store";
import sh from "./shell.module.css";
import ui from "./ui.module.css";

const TOOLS: { tool: Tool; icon: IconName; label: string; key: string }[] = [
  { tool: "select", icon: "select", label: "Select and move", key: "V" },
  { tool: "node", icon: "node", label: "Add node", key: "N" },
  { tool: "connect", icon: "connect", label: "Connect", key: "C" },
];

const BACKGROUNDS: { kind: Background["kind"]; label: string }[] = [
  { kind: "dots", label: "Dotted" },
  { kind: "grid", label: "Grid" },
  { kind: "light", label: "Light" },
  { kind: "dark", label: "Dark" },
];

export function TopBar({ project, nav }: { project: Project; nav: Nav }) {
  const store = useEditorStore();
  const page = useEditor((st) => st.page);
  const graph = useEditor((st) => st.graph);
  const tool = useEditor((st) => st.tool);
  const selection = useEditor((st) => st.selection);
  const canUndo = useEditor((st) => st.undoStack.length > 0);
  const canRedo = useEditor((st) => st.redoStack.length > 0);
  const st = () => store.getState();
  const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  const bg = page.background;
  const setBackground = (b: Background, save = true) => st().updatePage({ background: b }, { save });

  return (
    <header className={sh.topbar}>
      <nav aria-label="Breadcrumb" className={sh.crumbs}>
        <NavLink nav={nav} href={nav.projectsHref}>{project.name}</NavLink>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{page.name}</span>
      </nav>
      <span className={sh.stats}>
        {count(Object.keys(graph.nodes).length, "node")} · {count(Object.keys(graph.links).length, "link")} · {count(Object.keys(graph.notes).length, "note")}
      </span>

      <div className={sh.tools} role="toolbar" aria-label="Tools">
        {TOOLS.map((t) => (
          <button key={t.tool} type="button" className={ui.iconButton} aria-pressed={tool === t.tool} aria-label={`${t.label} (${t.key})`}
            title={`${t.label} (${t.key})`} onClick={() => st().setTool(t.tool)}>
            <Icon name={t.icon} />
          </button>
        ))}
        <button type="button" className={ui.iconButton} aria-label="Group selected nodes (G)" title="Group selected nodes (G)"
          disabled={selection.kind !== "nodes"} onClick={() => groupSelection(store)}>
          <Icon name="group" />
        </button>
        <button type="button" className={ui.iconButton} aria-pressed={tool === "note"} aria-label="Add note (T)" title="Add note (T)"
          onClick={() => addNoteForSelection(store) || st().setTool("note")}>
          <Icon name="note" />
        </button>
        <span className={sh.toolSep} />
        <button type="button" className={ui.iconButton} aria-label="Undo (⌘Z)" title="Undo (⌘Z)" disabled={!canUndo} onClick={() => st().undo()}>
          <Icon name="undo" />
        </button>
        <button type="button" className={ui.iconButton} aria-label="Redo (⌘⇧Z)" title="Redo (⌘⇧Z)" disabled={!canRedo} onClick={() => st().redo()}>
          <Icon name="redo" />
        </button>
        <button type="button" className={ui.iconButton} aria-label="Delete selection (Del)" title="Delete selection (Del)"
          disabled={selection.kind === "none"} onClick={() => deleteSelection(store)}>
          <Icon name="trash" />
        </button>
      </div>

      <div className={sh.backgrounds} role="group" aria-label="Background">
        {BACKGROUNDS.map((b) => (
          <button key={b.kind} type="button" className={sh.bgSwatch} data-kind={b.kind} aria-pressed={bg.kind === b.kind}
            aria-label={`${b.label} background`} title={`${b.label} background`}
            style={{ backgroundColor: backgroundColour({ kind: b.kind }) }} onClick={() => setBackground({ ...bg, kind: b.kind })} />
        ))}
        <label className={sh.bgSwatch} data-kind="custom" data-pressed={bg.kind === "custom"} title="Custom colour"
          style={{ backgroundColor: backgroundColour({ kind: "custom", colour: bg.colour }) }}>
          <ColourInput label="Custom background colour" value={backgroundColour({ kind: "custom", colour: bg.colour })}
            onLive={(colour) => setBackground({ kind: "custom", colour }, false)} onCommit={(colour) => setBackground({ kind: "custom", colour })} />
        </label>
      </div>

      <button type="button" className={`${ui.button} ${sh.share}`} disabled title="Sharing is coming soon">
        <Icon name="share" size={16} /> Share
      </button>
    </header>
  );
}
