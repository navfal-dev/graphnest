import type { Project } from "@/data-source/types";
import { addNoteForSelection, deleteSelection, groupSelection } from "./actions";
import { Backgrounds } from "./Backgrounds";
import { Icon, type IconName } from "./Icon";
import { NavLink, type Nav } from "./nav";
import { keys } from "./shortcuts";
import { useEditor, useEditorStore, type Tool } from "./store";
import sh from "./shell.module.css";
import ui from "./ui.module.css";

const TOOLS: { tool: Tool; icon: IconName; label: string; key: string }[] = [
  { tool: "select", icon: "select", label: "Select and move", key: "V" },
  { tool: "node", icon: "node", label: "Add node", key: "N" },
  { tool: "connect", icon: "connect", label: "Connect", key: "C" },
];

/** `onMenu`: opens the sidebar on narrow screens, where it isn't beside the canvas. */
export function TopBar({ project, nav, onMenu }: { project: Project; nav: Nav; onMenu?(): void }) {
  const store = useEditorStore();
  const page = useEditor((st) => st.page);
  const graph = useEditor((st) => st.graph);
  const tool = useEditor((st) => st.tool);
  const selection = useEditor((st) => st.selection);
  const canUndo = useEditor((st) => st.undoStack.length > 0);
  const canRedo = useEditor((st) => st.redoStack.length > 0);
  const st = () => store.getState();
  const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

  return (
    <header className={sh.topbar}>
      {onMenu && (
        <button type="button" className={ui.iconButton} aria-label="Open pages and projects" title="Pages and projects" onClick={onMenu}>
          <Icon name="menu" size={20} />
        </button>
      )}
      <nav aria-label="Breadcrumb" className={sh.crumbs}>
        <NavLink nav={nav} href={nav.projectsHref}>{project.name}</NavLink>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{page.name}</span>
      </nav>
      <span className={sh.stats}>
        {count(Object.keys(graph.nodes).length, "node")} · {count(Object.keys(graph.links).length, "link")} · {count(Object.keys(graph.notes).length, "note")}
      </span>

      <div className={sh.toolbar} role="toolbar" aria-label="Tools">
        <div className={sh.tools}>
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
        </div>
        <span className={sh.toolSep} />
        <div className={sh.edits}>
          <button type="button" className={ui.iconButton} aria-label={`Undo (${keys("⌘Z")})`} title={`Undo (${keys("⌘Z")})`} disabled={!canUndo} onClick={() => st().undo()}>
            <Icon name="undo" />
          </button>
          <button type="button" className={ui.iconButton} aria-label={`Redo (${keys("⌘⇧Z")})`} title={`Redo (${keys("⌘⇧Z")})`} disabled={!canRedo} onClick={() => st().redo()}>
            <Icon name="redo" />
          </button>
          <button type="button" className={ui.iconButton} aria-label="Delete selection (Del)" title="Delete selection (Del)"
            disabled={selection.kind === "none"} onClick={() => deleteSelection(store)}>
            <Icon name="trash" />
          </button>
        </div>
      </div>

      <Backgrounds className={sh.wideOnly} />
    </header>
  );
}
