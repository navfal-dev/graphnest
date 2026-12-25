"use client";

import { useEffect, useState } from "react";
import { initialsOf } from "@/core/style";
import type { GraphnestDataSource, ProjectSummary } from "@/data-source/types";
import { ConfirmDialog } from "./ConfirmDialog";
import { Icon } from "./Icon";
import { Logo } from "./Logo";
import { Message } from "./Message";
import { NavLink, type Nav } from "./nav";
import { RenameInput } from "./RenameInput";
import pr from "./projects.module.css";
import ui from "./ui.module.css";

export function ProjectsScreen({ ds, nav }: { ds: GraphnestDataSource; nav: Nav }) {
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<ProjectSummary | null>(null);
  const [attempt, setAttempt] = useState(0);
  const fail = (e: unknown) => setError(e instanceof Error ? e.message : "Something went wrong");

  useEffect(() => {
    ds.listProjects().then(setProjects, (e) => setError(e instanceof Error ? e.message : "Something went wrong"));
  }, [ds, attempt]);

  const create = async () => {
    setCreating(true);
    setError(null);
    try {
      const p = await ds.createProject({ name: "Untitled project" });
      nav.go(nav.projectHref(p.id));
    } catch (e) {
      fail(e);
      setCreating(false);
    }
  };

  const rename = (p: ProjectSummary, name: string) => {
    setRenaming(null);
    if (!name || name === p.name) return;
    setError(null);
    const set = (patch: Partial<ProjectSummary>) => setProjects((list) => list?.map((x) => (x.id === p.id ? { ...x, ...patch } : x)) ?? null);
    set({ name, iconText: initialsOf(name), updatedAt: new Date().toISOString() });
    ds.updateProject(p.id, { name }).catch((e) => {
      set({ name: p.name, iconText: p.iconText, updatedAt: p.updatedAt });
      fail(e);
    });
  };

  const remove = async (p: ProjectSummary) => {
    await ds.deleteProject(p.id);
    setProjects((list) => list?.filter((x) => x.id !== p.id) ?? null);
  };

  return (
    <div className={pr.page}>
      <header className={pr.header}>
        <Logo />
        <div className={pr.headerActions}>
          {nav.starHref && (
            <a href={nav.starHref} target="_blank" rel="noreferrer" className={`${ui.button} ${pr.star}`}><Icon name="star" size={16} /> Star on GitHub</a>
          )}
          {nav.accountHref && <NavLink nav={nav} href={nav.accountHref} className={ui.button}>Account</NavLink>}
          {nav.signOut && (
            <button type="button" className={ui.button} onClick={() => {
              setError(null);
              nav.signOut!().catch(fail);
            }}>
              <Icon name="signOut" size={16} /> Sign out
            </button>
          )}
        </div>
      </header>
      <main className={pr.main}>
        <div className={pr.titleRow}>
          <h1>Projects</h1>
          <button type="button" className={`${ui.button} ${ui.primary}`} onClick={create} disabled={creating}>
            {creating ? <><span className={ui.spinner} aria-hidden="true" /> Creating…</> : <><Icon name="plus" size={16} /> New project</>}
          </button>
        </div>
        {error && (
          <div className={pr.error} role="alert">
            <span><Message text={error} /></span>
            {projects === null && (
              <button type="button" className={ui.button} onClick={() => {
                setError(null);
                setAttempt(attempt + 1);
              }}>Try again</button>
            )}
          </div>
        )}
        {projects === null && !error && (
          <ul className={pr.grid} aria-busy="true" aria-label="Loading projects">
            {[0, 1, 2].map((i) => (
              <li key={i} className={`${pr.card} ${pr.skeleton}`}>
                <div className={pr.cover} />
                <span className={pr.skeletonLine} />
                <span className={pr.skeletonLine} />
              </li>
            ))}
          </ul>
        )}
        {projects?.length === 0 && (
          <div className={pr.empty}>
            <h2>No projects yet</h2>
            <p>A project holds pages, and each page is a canvas for one topic.</p>
          </div>
        )}
        {!!projects?.length && (
          <ul className={pr.grid}>
            {projects.map((p) => (
              <li key={p.id} className={pr.card}>
                <div className={pr.cover} style={{ "--c": p.colour } as React.CSSProperties} aria-hidden="true">
                  <span className={pr.badge} style={{ background: p.colour }}>{p.iconText}</span>
                </div>
                {renaming === p.id ? (
                  <RenameInput name={p.name} label="Project name" onDone={(name) => rename(p, name)} />
                ) : (
                  <NavLink nav={nav} href={nav.projectHref(p.id)} className={pr.name}>{p.name}</NavLink>
                )}
                <small className={pr.muted}>
                  {p.pageCount} {p.pageCount === 1 ? "page" : "pages"} · edited {ago(p.updatedAt)}
                </small>
                <div className={pr.actions}>
                  <button type="button" className={ui.iconButton} aria-label={`Rename ${p.name}`} title="Rename" onClick={() => setRenaming(p.id)}>
                    <Icon name="edit" size={16} />
                  </button>
                  <button type="button" className={ui.iconButton} aria-label={`Delete ${p.name}`} title="Delete" onClick={() => setDeleting(p)}>
                    <Icon name="trash" size={16} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
      {deleting && (
        <ConfirmDialog title={`Delete “${deleting.name}”?`} action="Delete project" busyLabel="Deleting…"
          onConfirm={() => remove(deleting)} onClose={() => setDeleting(null)}>
          {deleting.pageCount === 1 ? "Its page goes" : `All ${deleting.pageCount} pages go`} with it. This can&apos;t be undone.
        </ConfirmDialog>
      )}
    </div>
  );
}

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [["year", 31536000], ["month", 2592000], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60]];

function ago(iso: string) {
  const s = (new Date(iso).getTime() - Date.now()) / 1000;
  const fmt = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  for (const [unit, size] of UNITS) if (Math.abs(s) >= size) return fmt.format(Math.round(s / size), unit);
  return "just now";
}
