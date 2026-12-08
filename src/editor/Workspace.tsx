"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { StoreApi } from "zustand";
import { initialsOf, themeFor } from "@/core/style";
import type { GraphnestDataSource, Project } from "@/data-source/types";
import { Canvas } from "./Canvas";
import { Inspector } from "./Inspector";
import type { Nav } from "./nav";
import { handleShortcut } from "./shortcuts";
import { Sidebar, type PageActions } from "./Sidebar";
import { createEditorStore, EditorContext, useEditor, useEditorStore, type EditorState } from "./store";
import { TopBar } from "./TopBar";
import sh from "./shell.module.css";

export interface WorkspaceProps {
  ds: GraphnestDataSource;
  projectId: string;
  /** Missing on /p/[projectId]: the first page opens. */
  pageId: string | undefined;
  nav: Nav;
}

/** The editor screen: loads a project and page through the data source, then shows sidebar, canvas and panels. */
export function Workspace({ ds, projectId, pageId, nav }: WorkspaceProps) {
  const [project, setProject] = useState<Project | null>(null);
  const [store, setStore] = useState<StoreApi<EditorState> | null>(null);
  const [error, setError] = useState<string | null>(null);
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
      (e) => !stale && setError(messageOf(e)),
    );
    return () => {
      stale = true;
    };
  }, [ds, projectId]);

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
        setStore(createEditorStore(ds, data, prefs));
        setError(null);
      },
      (e) => !stale && setError(messageOf(e)),
    );
    return () => {
      stale = true;
    };
  }, [ds, nav, projectId, pageId, ready]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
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
        const page = pages.find((p) => p.id === id);
        if (!page || pages.length < 2) return;
        if (!window.confirm(`Delete “${page.name}”? This can't be undone.`)) return;
        try {
          await ds.deletePage(id);
          const st = current.current.store?.getState();
          if (st?.page.id === id) st.discard();
          const i = pages.indexOf(page);
          const rest = pages.filter((p) => p.id !== id);
          update((p) => ({ ...p, pages: rest, pageCount: rest.length }));
          if (current.current.store?.getState().page.id === id) go(rest[Math.max(0, i - 1)].id, true);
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
    }),
    [nav, projectId],
  );

  if (error && !store) {
    return (
      <div className={sh.message} role="alert">
        <h1>We couldn&apos;t open this page</h1>
        <p>{error}</p>
        <a href={nav.projectsHref}>Back to projects</a>
      </div>
    );
  }
  if (!store || !project) {
    return (
      <div className={sh.loading} role="status">
        <span className={sh.spinner} aria-hidden="true" />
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
      <Shell project={project} nav={shellNav} ds={ds} actions={actions} currentId={targetId} loading={loading} />
      {(toast || error) && <div className={sh.toast} role="status">{toast ?? error}</div>}
    </EditorContext.Provider>
  );
}

function Shell(p: { project: Project; nav: Nav; ds: GraphnestDataSource; actions: PageActions; currentId: string; loading: boolean }) {
  const store = useEditorStore();
  const background = useEditor((st) => st.page.background);
  const pageId = useEditor((st) => st.page.id);
  const root = useRef<HTMLDivElement>(null);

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
    <div ref={root} className={sh.app} data-theme={themeFor(background)} onKeyDown={(e) => handleShortcut(store, e, root.current!)}>
      <Sidebar project={p.project} nav={p.nav} ds={p.ds} actions={p.actions} currentId={p.currentId} />
      <main className={sh.main}>
        <TopBar project={p.project} nav={p.nav} />
        {p.loading && <div className={sh.pageLoading} role="status"><span className="visually-hidden">Loading page…</span></div>}
        <Canvas key={pageId} />
      </main>
      <Inspector />
    </div>
  );
}

function messageOf(e: unknown) {
  return e instanceof Error ? e.message : "Something went wrong";
}
