"use client";

import { useEffect, useState } from "react";
import type { GraphnestDataSource, ProjectSummary } from "@/data-source/types";
import { Icon } from "./Icon";
import { Logo } from "./Logo";
import { NavLink, type Nav } from "./nav";
import pr from "./projects.module.css";
import ui from "./ui.module.css";

export function ProjectsScreen({ ds, nav }: { ds: GraphnestDataSource; nav: Nav }) {
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const fail = (e: unknown) => setError(e instanceof Error ? e.message : "Something went wrong");

  useEffect(() => {
    ds.listProjects().then(setProjects, (e) => setError(e instanceof Error ? e.message : "Something went wrong"));
  }, [ds]);

  const create = async () => {
    setCreating(true);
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
    setProjects((list) => list?.map((x) => (x.id === p.id ? { ...x, name } : x)) ?? null);
    ds.updateProject(p.id, { name }).catch(fail);
  };

  const remove = async (p: ProjectSummary) => {
    if (!window.confirm(`Delete “${p.name}” and its ${p.pageCount} ${p.pageCount === 1 ? "page" : "pages"}?`)) return;
    try {
      await ds.deleteProject(p.id);
      setProjects((list) => list?.filter((x) => x.id !== p.id) ?? null);
    } catch (e) {
      fail(e);
    }
  };

  return (
    <div className={pr.page}>
      <header className={pr.header}>
        <Logo />
        <button type="button" className={ui.button} onClick={nav.signOut}>
          <Icon name="signOut" size={16} /> Sign out
        </button>
      </header>
      <main className={pr.main}>
        <div className={pr.titleRow}>
          <h1>Projects</h1>
          <button type="button" className={`${ui.button} ${ui.primary}`} onClick={create} disabled={creating}>
            <Icon name="plus" size={16} /> New project
          </button>
        </div>
        {error && <p className={pr.error} role="alert">{error}</p>}
        {projects === null && !error && <p className={pr.muted} aria-busy="true">Loading projects…</p>}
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
                  <input className={ui.input} defaultValue={p.name} autoFocus maxLength={120} aria-label="Project name"
                    onFocus={(e) => e.currentTarget.select()}
                    onBlur={(e) => rename(p, e.currentTarget.value.trim())}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") e.currentTarget.blur();
                      if (e.key === "Escape") {
                        e.currentTarget.value = p.name;
                        e.currentTarget.blur();
                      }
                    }} />
                ) : (
                  <NavLink nav={nav} href={nav.projectHref(p.id)} className={pr.name}>{p.name}</NavLink>
                )}
                <small className={pr.muted}>
                  {p.pageCount} {p.pageCount === 1 ? "page" : "pages"} · edited {ago(p.updatedAt)}
                </small>
                <div className={pr.actions}>
                  <button type="button" className={ui.iconButton} aria-label={`Rename ${p.name}`} title="Rename" onClick={() => setRenaming(p.id)}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4" />
                    </svg>
                  </button>
                  <button type="button" className={ui.iconButton} aria-label={`Delete ${p.name}`} title="Delete" onClick={() => remove(p)}>
                    <Icon name="trash" size={16} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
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
