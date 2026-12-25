"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { StoreApi } from "zustand";
import { initialsOf, themeFor } from "@/core/style";
import type { GraphnestDataSource, Project } from "@/data-source/types";
import { Canvas } from "./Canvas";
import { Icon } from "./Icon";
import { Inspector } from "./Inspector";
import { Message, messageTime } from "./Message";
import { NavLink, type Nav } from "./nav";
import { handleShortcut } from "./shortcuts";
import { Sidebar, type PageActions } from "./Sidebar";
import { createEditorStore, EditorContext, useEditor, useEditorStore, type EditorState } from "./store";
import { TopBar } from "./TopBar";
import { useMedia } from "./use-media";
import sh from "./shell.module.css";
import ui from "./ui.module.css";

export interface WorkspaceProps {
  ds: GraphnestDataSource;
  projectId: string;
  /** Missing when only the project is known: the first page opens. */
  pageId: string | undefined;
  nav: Nav;
}

/** The editor screen: loads a project and page through the data source, then shows sidebar, canvas and panels. */
export function Workspace({ ds, projectId, pageId, nav }: WorkspaceProps) {
  const [project, setProject] = useState<Project | null>(null);
  const [store, setStore] = useState<StoreApi<EditorState> | null>(null);
  const [error, setError] = useState<{ text: string; missing: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  // The page link last clicked, and the store that was showing then: the old page stays up until the new one loads.
  const [pending, setPending] = useState<{ href: string; from: StoreApi<EditorState> | null } | null>(null);
  const current = useRef({ project, store });
  useEffect(() => {
    current.current = { project, store };
  });

  useEffect(() => {
    let stale = false;
    ds.getProject(projectId).then(
      (p) => !stale && setProject(p),
      (e) => !stale && setError(problem(e)),
    );
    return () => {
      stale = true;
    };
  }, [ds, projectId, attempt]);

  // The previous page stays on screen until the next one has loaded.
  const ready = project?.id === projectId;
  useEffect(() => {
    const proj = current.current.project;
    if (!ready || !proj) return;
    if (!pageId) {
      if (proj.pages[0]) nav.go(nav.pageHref(projectId, proj.pages[0].id), { replace: true });
      return;
    }
    let stale = false;
    const prev = current.current.store;
    void prev?.getState().flush();
    Promise.all([ds.getPageGraph(pageId), prev ? prev.getState().prefs : ds.getPreferences()]).then(
      ([data, prefs]) => {
        if (stale) return;
        // The list counted the nodes when the project was opened; the page being left may have gained or lost some.
        const left = prev?.getState();
        if (left) setProject((p) => p && { ...p, pages: p.pages.map((pg) => (pg.id === left.page.id ? { ...pg, nodeCount: Object.keys(left.graph.nodes).length } : pg)) });
        setStore(createEditorStore(ds, data, prefs));
        setError(null);
      },
      (e) => !stale && setError(problem(e)),
    );
    return () => {
      stale = true;
    };
  }, [ds, nav, projectId, pageId, ready, attempt]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), messageTime(toast));
    return () => clearTimeout(t);
  }, [toast]);

  const actions = useMemo<PageActions>(() => {
    const fail = (e: unknown) => setToast(messageOf(e));
    const go = (id: string, replace = false) => nav.go(nav.pageHref(projectId, id), { replace });
    const update = (fn: (p: Project) => Project) => setProject((p) => (p ? fn(p) : p));
    return {
      async add() {
        try {
          const n = current.current.project?.pages.length ?? 0;
          const page = await ds.createPage(projectId, { name: `Page ${n + 1}` });
          update((p) => ({ ...p, pages: [...p.pages, page], pageCount: p.pageCount + 1 }));
          go(page.id);
        } catch (e) {
          fail(e);
        }
      },
      rename(id, name) {
        const setName = (name: string) => update((p) => ({ ...p, pages: p.pages.map((pg) => (pg.id === id ? { ...pg, name } : pg)) }));
        const old = current.current.project?.pages.find((pg) => pg.id === id)?.name;
        setName(name);
        const st = current.current.store?.getState();
        if (st?.page.id === id) st.updatePage({ name });
        else
          ds.updatePage(id, { name }).catch((e) => {
            if (old) setName(old);
            fail(e);
          });
      },
      renameProject(name) {
        const old = current.current.project?.name;
        update((p) => ({ ...p, name, iconText: initialsOf(name) }));
        ds.updateProject(projectId, { name }).catch((e) => {
          if (old) update((p) => ({ ...p, name: old, iconText: initialsOf(old) }));
          fail(e);
        });
      },
      move(id, to) {
        update((p) => {
          const pages = [...p.pages];
          const [pg] = pages.splice(pages.findIndex((x) => x.id === id), 1);
          pages.splice(to, 0, pg);
          return { ...p, pages: pages.map((x, i) => ({ ...x, position: i })) };
        });
        ds.updatePage(id, { position: to }).catch(fail);
      },
      async duplicate(id) {
        try {
          const st = current.current.store?.getState();
          if (st?.page.id === id) await st.flush();
          const page = await ds.duplicatePage(id);
          update((p) => ({ ...p, pages: [...p.pages, page], pageCount: p.pageCount + 1 }));
          go(page.id);
        } catch (e) {
          fail(e);
        }
      },
      async remove(id) {
        const pages = current.current.project?.pages ?? [];
        const i = pages.findIndex((p) => p.id === id);
        if (i < 0 || pages.length < 2) return;
        await ds.deletePage(id);
        const st = current.current.store?.getState();
        if (st?.page.id === id) st.discard();
        const rest = pages.filter((p) => p.id !== id);
        update((p) => ({ ...p, pages: rest, pageCount: rest.length }));
        if (st?.page.id === id) go(rest[Math.max(0, i - 1)].id, true);
      },
      async newProject() {
        try {
          const created = await ds.createProject({ name: "Untitled project" });
          nav.go(nav.projectHref(created.id));
        } catch (e) {
          fail(e);
        }
      },
    };
  }, [ds, nav, projectId]);

  const shellNav = useMemo<Nav>(
    () => ({
      ...nav,
      go(href, opts) {
        const { store } = current.current;
        if (href !== nav.pageHref(projectId, store?.getState().page.id ?? "")) setPending({ href, from: store });
        nav.go(href, opts);
      },
      signOut: nav.signOut && (async () => {
        try {
          await current.current.store?.getState().flush();
          await nav.signOut!();
        } catch (e) {
          setToast(messageOf(e));
        }
      }),
    }),
    [nav, projectId],
  );

  if (error && !store) {
    return (
      <div className={sh.message} role="alert">
        <h1>{error.missing ? "This page isn't here" : "We couldn't open this page"}</h1>
        <p>{error.text}</p>
        <div className={sh.messageActions}>
          {!error.missing && (
            <button type="button" className={`${ui.button} ${ui.primary}`} onClick={() => {
              setError(null);
              setAttempt(attempt + 1);
            }}>Try again</button>
          )}
          <NavLink nav={nav} href={nav.projectsHref} className={ui.button}>Back to projects</NavLink>
        </div>
      </div>
    );
  }
  if (!store || !project) {
    return (
      <div className={sh.loading} role="status">
        <span className={ui.spinner} aria-hidden="true" />
        Loading project…
      </div>
    );
  }

  const shownId = store.getState().page.id;
  const pendingId = pending?.from === store ? project.pages.find((pg) => nav.pageHref(projectId, pg.id) === pending.href)?.id : undefined;
  const targetId = pendingId ?? pageId ?? shownId;
  const loading = !error && (pending?.from === store || targetId !== shownId);

  return (
    <EditorContext.Provider value={store}>
      <Shell project={project} nav={shellNav} ds={ds} actions={actions} currentId={targetId} loading={loading} toast={toast ?? error?.text ?? null} />
    </EditorContext.Provider>
  );
}

function Shell(p: { project: Project; nav: Nav; ds: GraphnestDataSource; actions: PageActions; currentId: string; loading: boolean; toast: string | null }) {
  const store = useEditorStore();
  const background = useEditor((st) => st.page.background);
  const pageId = useEditor((st) => st.page.id);
  const selected = useEditor((st) => st.selection.kind);
  const root = useRef<HTMLDivElement>(null);

  // Narrow screens (matches shell.module.css): the canvas has the screen, and the side panels open over or under it one at a time.
  const narrow = useMedia("(max-width: 900px)");
  const [panel, setPanel] = useState<"menu" | "settings" | null>(null);
  const [was, setWas] = useState({ page: p.currentId, selected });
  if (was.page !== p.currentId || was.selected !== selected) {
    setWas({ page: p.currentId, selected });
    // Another page was picked, or a tap on empty canvas let go of what was being edited.
    if (was.page !== p.currentId || selected === "none") setPanel(null);
  }
  const close = () => setPanel(null);
  const sidebar = <Sidebar project={p.project} nav={p.nav} ds={p.ds} actions={p.actions} currentId={p.currentId} onClose={narrow ? close : undefined} />;

  // Send what's queued when the tab hides, the page unloads or the connection returns.
  useEffect(() => {
    const flush = () => void store.getState().flush();
    const onVisibility = () => document.visibilityState === "hidden" && flush();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flush);
    window.addEventListener("online", flush);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("online", flush);
      flush();
    };
  }, [store]);

  return (
    <div ref={root} className={sh.app} data-theme={themeFor(background)} data-panel={narrow ? panel : undefined} onKeyDown={(e) => handleShortcut(store, e, root.current!)}>
      {!narrow ? sidebar : panel === "menu" && <Drawer onClose={close}>{sidebar}</Drawer>}
      <main className={sh.main}>
        <TopBar project={p.project} nav={p.nav} onMenu={narrow ? () => setPanel("menu") : undefined} />
        {p.loading && <div className={sh.pageLoading} role="status"><span className="visually-hidden">Loading page…</span></div>}
        <div className={sh.stage}>
          <Canvas key={pageId} />
          <SaveAlert />
          {narrow && panel !== "settings" && (
            <button type="button" className={`${ui.button} ${sh.editButton}`} data-selected={selected !== "none"} onClick={() => setPanel("settings")}>
              <Icon name="sliders" size={16} /> {EDIT[selected]}
            </button>
          )}
        </div>
      </main>
      {(!narrow || panel === "settings") && <Inspector onClose={narrow ? close : undefined} />}
      {p.toast && <div className={sh.toast} role="alert"><Message text={p.toast} /></div>}
    </div>
  );
}

const EDIT = { none: "Page", nodes: "Edit node", link: "Edit link", group: "Edit group", note: "Edit note" };

/** The sidebar as a menu over the canvas. A real dialog, so Escape, focus and what's behind it are the browser's work. */
function Drawer({ children, onClose }: { children: React.ReactNode; onClose(): void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog ref={ref} className={sh.drawer} aria-label="Pages and projects" onClose={(e) => e.target === e.currentTarget && onClose()}
      onClick={(e) => e.target === e.currentTarget && onClose()}>
      {children}
    </dialog>
  );
}

/** Over the canvas while changes can't be saved, so nobody closes the tab thinking they were. */
function SaveAlert() {
  const store = useEditorStore();
  const error = useEditor((st) => st.saveError);
  const saving = useEditor((st) => st.saveStatus === "saving");
  if (!error) return null;
  return (
    <div className={sh.saveAlert} role="alert">
      <span><Message text={error} /></span>
      <button type="button" className={ui.button} disabled={saving} onClick={() => void store.getState().flush()}>{saving ? "Trying…" : "Try again"}</button>
    </div>
  );
}

function messageOf(e: unknown) {
  return e instanceof Error ? e.message : "Something went wrong";
}

/** A page or project that doesn't exist (any more) is worth other words, and no "Try again". */
function problem(e: unknown) {
  const missing = (e as { status?: unknown }).status === 404;
  return { missing, text: missing ? "It may have been deleted, or it belongs to another account." : messageOf(e) };
}
