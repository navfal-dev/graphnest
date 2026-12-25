import { useMemo, useRef, useState } from "react";
import type { GraphnestDataSource, PageSummary, Project, ProjectSummary } from "@/data-source/types";
import { matchesSearch } from "./actions";
import { ConfirmDialog } from "./ConfirmDialog";
import { Icon } from "./Icon";
import { Logo } from "./Logo";
import { NavLink, type Nav } from "./nav";
import { Popover } from "./Popover";
import { RenameInput } from "./RenameInput";
import { keys } from "./shortcuts";
import { useEditor, useEditorStore } from "./store";
import sh from "./shell.module.css";
import ui from "./ui.module.css";

export interface PageActions {
  add(): void;
  rename(id: string, name: string): void;
  move(id: string, to: number): void;
  duplicate(id: string): void;
  /** Rejects when the page couldn't be deleted. */
  remove(id: string): Promise<void>;
  newProject(): void;
  renameProject(name: string): void;
}

interface Props {
  project: Project;
  nav: Nav;
  ds: GraphnestDataSource;
  actions: PageActions;
  /** The page being shown, or the one being opened. */
  currentId: string;
  /** Set when the sidebar is a menu over the canvas (narrow screens): always full, and its button closes it. */
  onClose?(): void;
}

export function Sidebar(p: Props) {
  const store = useEditorStore();
  const wide = useEditor((st) => st.prefs.ui.sidebarOpen ?? true);
  const open = wide || !!p.onClose;
  const pageId = p.currentId;
  const toggle = () => {
    const st = store.getState();
    st.updatePrefs({ ui: { ...st.prefs.ui, sidebarOpen: !open } });
  };
  const toggleButton = p.onClose ? (
    <button type="button" className={ui.iconButton} onClick={p.onClose} aria-label="Close menu"><Icon name="close" /></button>
  ) : (
    <button type="button" className={ui.iconButton} onClick={toggle} aria-expanded={open} aria-label={open ? "Collapse sidebar" : "Expand sidebar"}>
      <Icon name="sidebar" />
    </button>
  );

  if (!open) {
    return (
      <nav className={sh.rail} aria-label="Pages" data-sidebar>
        <Logo compact />
        {toggleButton}
        <button type="button" className={ui.iconButton} aria-label="New page" title="New page" onClick={p.actions.add}>
          <Icon name="plus" />
        </button>
        {p.project.pages.map((pg) => (
          <NavLink key={pg.id} nav={p.nav} href={p.nav.pageHref(p.project.id, pg.id)} className={sh.railPage}
            aria-current={pg.id === pageId ? "page" : undefined} aria-label={pg.name} title={pg.name}>
            <Icon name="page" />
          </NavLink>
        ))}
      </nav>
    );
  }

  return (
    <aside className={sh.sidebar} data-sidebar>
      <div className={sh.brand}>
        <Logo />
        {toggleButton}
      </div>
      <Search />
      <ProjectSwitcher {...p} />
      <PageList {...p} />
      <GroupList />
      <footer className={sh.footer}>
        <SaveStatus />
        {p.nav.starHref && (
          <a href={p.nav.starHref} target="_blank" rel="noreferrer" className={ui.iconButton} aria-label="Star Graphnest on GitHub" title="Star Graphnest on GitHub">
            <Icon name="star" />
          </a>
        )}
        {p.nav.signOut && (
          <button type="button" className={ui.iconButton} aria-label="Sign out" title="Sign out" onClick={p.nav.signOut}>
            <Icon name="signOut" />
          </button>
        )}
      </footer>
    </aside>
  );
}

function Search() {
  const store = useEditorStore();
  const query = useEditor((st) => st.search);
  const graph = useEditor((st) => st.graph);
  const count = useMemo(() => matchesSearch(graph, query)?.size, [graph, query]);
  return (
    <div className={sh.search}>
      <Icon name="search" size={16} />
      <input data-search type="search" placeholder="Search" aria-label="Search nodes and notes on this page" value={query}
        onChange={(e) => store.getState().setSearch(e.target.value)}
        onKeyDown={(e) => {
          const st = store.getState();
          if (e.key === "Escape") {
            st.setSearch("");
            e.currentTarget.blur();
          } else if (e.key === "Enter") {
            const ids = [...(matchesSearch(st.graph, st.search) ?? [])];
            if (ids.length) st.select({ kind: "nodes", ids });
          }
        }} />
      {count === undefined ? <kbd className={ui.kbd}>{keys("⌘K")}</kbd> : <span className={sh.count} aria-live="polite">{count} found</span>}
    </div>
  );
}

function ProjectSwitcher({ project, nav, ds, actions }: Props) {
  const [open, setOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [list, setList] = useState<ProjectSummary[] | "failed" | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const toggle = () => {
    if (!open) {
      setList(null);
      ds.listProjects().then(setList, () => setList("failed"));
    }
    setOpen(!open);
  };
  return (
    <div className={sh.switcher}>
      {renaming ? (
        <RenameInput name={project.name} label="Project name" className={sh.switcherInput} onDone={(name) => {
          setRenaming(false);
          if (name && name !== project.name) actions.renameProject(name);
        }} />
      ) : (
      <button ref={button} type="button" className={sh.switcherButton} aria-expanded={open} onClick={toggle}>
        <span className={sh.badge} style={{ background: project.colour }}>{project.iconText}</span>
        <span className={sh.switcherText}>
          <small>Project</small>
          <b>{project.name}</b>
        </span>
        <Icon name="chevron" size={16} />
      </button>
      )}
      {open && (
        <Popover label="Projects" trigger={button} onClose={() => setOpen(false)} style={{ left: 0, right: 0, top: "calc(100% + 6px)" }}>
          {list === null && <p className={sh.menuNote} role="status"><span className={ui.spinner} aria-hidden="true" /> Loading…</p>}
          {list === "failed" && <p className={sh.menuNote} role="alert">We couldn&apos;t load your projects.</p>}
          {Array.isArray(list) && list.map((pr) => (
            <NavLink key={pr.id} nav={nav} href={nav.projectHref(pr.id)} aria-current={pr.id === project.id ? "true" : undefined} onClick={() => setOpen(false)}>
              <span className={sh.badge} style={{ background: pr.colour }}>{pr.iconText}</span>
              <span className={sh.grow}>{pr.name}</span>
              <small className={sh.muted}>{pr.pageCount} {pr.pageCount === 1 ? "page" : "pages"}</small>
            </NavLink>
          ))}
          <hr />
          <button type="button" onClick={() => {
            setOpen(false);
            setRenaming(true);
          }}>
            <Icon name="edit" size={16} /> Rename project
          </button>
          <NavLink nav={nav} href={nav.projectsHref}><Icon name="grid" size={16} /> All projects</NavLink>
          <button type="button" onClick={() => {
            setOpen(false);
            actions.newProject();
          }}><Icon name="plus" size={16} /> New project</button>
        </Popover>
      )}
    </div>
  );
}

function PageList({ project, nav, actions, currentId }: Props) {
  const shownId = useEditor((st) => st.page.id);
  const liveCount = useEditor((st) => Object.keys(st.graph.nodes).length);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<PageSummary | null>(null);
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null);
  const [drag, setDrag] = useState<{ id: string; over: number | null } | null>(null);
  const pages = project.pages;

  const openMenu = (id: string, x: number, y: number) => setMenu({ id, x, y });
  const run = (fn: () => void) => () => {
    setMenu(null);
    fn();
  };

  return (
    <section className={sh.section} aria-labelledby="pages-heading">
      <div className={sh.sectionHead}>
        <h2 id="pages-heading">Pages</h2>
        <button type="button" className={ui.iconButton} aria-label="Add page" title="Add page" onClick={actions.add}>
          <Icon name="plus" size={16} />
        </button>
      </div>
      <ul className={sh.list}>
        {pages.map((pg, i) => (
          <li key={pg.id} className={sh.pageItem} data-drop={drag?.over === i && drag.id !== pg.id}
            draggable={renaming !== pg.id}
            onDragStart={(e) => {
              e.dataTransfer.effectAllowed = "move";
              e.dataTransfer.setData("text/plain", pg.id);
              setDrag({ id: pg.id, over: null });
            }}
            onDragOver={(e) => {
              if (!drag) return;
              e.preventDefault();
              if (drag.over !== i) setDrag({ ...drag, over: i });
            }}
            onDrop={(e) => {
              e.preventDefault();
              if (drag && drag.id !== pg.id) actions.move(drag.id, i);
              setDrag(null);
            }}
            onDragEnd={() => setDrag(null)}
            onContextMenu={(e) => {
              e.preventDefault();
              openMenu(pg.id, e.clientX, e.clientY);
            }}>
            {renaming === pg.id ? (
              <RenameInput name={pg.name} label="Page name" className={sh.renameInput} onDone={(name) => {
                setRenaming(null);
                if (name && name !== pg.name) actions.rename(pg.id, name);
              }} />
            ) : (
              <NavLink nav={nav} href={nav.pageHref(project.id, pg.id)} className={sh.pageLink} aria-current={pg.id === currentId ? "page" : undefined}
                onDoubleClick={() => setRenaming(pg.id)}>
                <Icon name="page" size={16} />
                <span className={sh.grow}>{pg.name}</span>
                <small className={sh.muted}>{pg.id === shownId ? liveCount : pg.nodeCount}</small>
              </NavLink>
            )}
            <button type="button" className={`${ui.iconButton} ${sh.pageMore}`} aria-label={`Options for ${pg.name}`} aria-expanded={menu?.id === pg.id}
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                openMenu(pg.id, r.left, r.bottom + 4);
              }}>
              <Icon name="more" size={16} />
            </button>
          </li>
        ))}
      </ul>
      {menu && (() => {
        const i = pages.findIndex((x) => x.id === menu.id);
        const pg = pages[i];
        if (!pg) return null;
        return (
          <Popover label={`Options for ${pg.name}`} onClose={() => setMenu(null)} /* kept on the screen: a menu is about 212 by 230 */
            style={{ position: "fixed", left: Math.max(8, Math.min(menu.x, innerWidth - 220)), top: Math.max(8, Math.min(menu.y, innerHeight - 238)) }}>
            <button type="button" onClick={run(() => setRenaming(pg.id))}>Rename</button>
            <button type="button" onClick={run(() => actions.duplicate(pg.id))}>Duplicate</button>
            <button type="button" disabled={i === 0} onClick={run(() => actions.move(pg.id, i - 1))}>Move up</button>
            <button type="button" disabled={i === pages.length - 1} onClick={run(() => actions.move(pg.id, i + 1))}>Move down</button>
            <hr />
            <button type="button" className={ui.danger} disabled={pages.length < 2} onClick={run(() => setDeleting(pg))}
              title={pages.length < 2 ? "A project needs at least one page" : undefined}>
              Delete
            </button>
          </Popover>
        );
      })()}
      {deleting && (
        <ConfirmDialog title={`Delete “${deleting.name}”?`} action="Delete page" busyLabel="Deleting…"
          onConfirm={() => actions.remove(deleting.id)} onClose={() => setDeleting(null)}>
          Everything on the page goes with it. This can&apos;t be undone.
        </ConfirmDialog>
      )}
    </section>
  );
}

function GroupList() {
  const store = useEditorStore();
  const graph = useEditor((st) => st.graph);
  const selection = useEditor((st) => st.selection);
  const groups = Object.values(graph.groups).sort((a, b) => a.position - b.position);
  const nodes = Object.values(graph.nodes);
  if (!groups.length) return null;
  return (
    <section className={sh.section} aria-labelledby="groups-heading">
      <div className={sh.sectionHead}>
        <h2 id="groups-heading">Groups on this page</h2>
      </div>
      <ul className={sh.list}>
        {groups.map((g) => (
          <li key={g.id} className={sh.groupItem} data-hidden={g.hidden}>
            <button type="button" className={sh.groupButton} aria-pressed={selection.kind === "group" && selection.id === g.id}
              onClick={() => store.getState().select({ kind: "group", id: g.id })}>
              <svg className={sh.folder} width="16" height="12" viewBox="0 0 16 12" fill={g.colour} aria-hidden="true">
                <path d="M0 2a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v1h6a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2z" />
              </svg>
              <span className={sh.grow}>{g.name || "Untitled group"}</span>
              <small className={sh.muted}>{nodes.filter((n) => n.groupId === g.id).length}</small>
            </button>
            <button type="button" className={ui.iconButton} aria-pressed={g.hidden} aria-label={`${g.hidden ? "Show" : "Hide"} ${g.name || "group"}`}
              onClick={() => store.getState().commit([{ type: "updateGroup", id: g.id, patch: { hidden: !g.hidden } }])}>
              <Icon name={g.hidden ? "eyeOff" : "eye"} size={16} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

const STATUS = {
  saved: ["check", "All changes saved"],
  saving: ["progress", "Saving…"],
  offline: ["cloudOff", "Offline, changes queued"],
  error: ["alert", "Couldn't save changes"],
} as const;

function SaveStatus() {
  const status = useEditor((st) => st.saveStatus);
  const [icon, text] = STATUS[status];
  return (
    <span className={sh.status} data-status={status} role="status">
      <span className={sh.statusTile}><Icon name={icon} size={13} /></span>
      {text}
    </span>
  );
}
