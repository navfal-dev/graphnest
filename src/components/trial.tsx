"use client";
// The trial: the same editor, saving to this browser instead of an account.
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { httpDataSource } from "@/data-source/http";
import { createLocalDataSource } from "@/data-source/local";
import { moveProject } from "@/data-source/move";
import { Message } from "@/editor/Message";
import { ProjectsScreen } from "@/editor/ProjectsScreen";
import { Workspace } from "@/editor/Workspace";
import ui from "@/editor/ui.module.css";
import { useNav } from "./use-nav";
import s from "./trial.module.css";

const trial = createLocalDataSource();
const SAVE_HREF = "/app/save-trial";
const messageOf = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

/** Says where the map lives, on every trial screen. */
export function TrialFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className={s.frame}>
      <div className={s.bar} role="note">
        <span><b>This map is saved only in this browser.</b> Clearing your browser data erases it.</span>
        {/* Signed-in people skip the form: the proxy sends them straight to the page after it. */}
        <Link href={`/signup?next=${SAVE_HREF}`} prefetch={false}>
          Save it to <span data-when="signed-out">a free account</span><span data-when="signed-in">your account</span>
        </Link>
      </div>
      <div className={s.screen}>{children}</div>
    </div>
  );
}

/** The first visit opens the example map. After that it lists what's in this browser. */
export function TrialHome() {
  const nav = useNav("/try");
  const [state, setState] = useState<{ ready: boolean; error?: string }>({ ready: false });
  useEffect(() => {
    const open = async () => (trial.started() ? null : trial.start());
    open().then(
      (p) => (p ? nav.go(nav.pageHref(p.id, p.pages[0].id), { replace: true }) : setState({ ready: true })),
      (e) => setState({ ready: false, error: messageOf(e) }),
    );
  }, [nav]);
  if (state.ready) return <ProjectsScreen ds={trial} nav={nav} />;
  if (state.error) return <p className={s.message} role="alert">{state.error}</p>;
  return <p className={s.message} role="status"><span className={ui.spinner} aria-hidden="true" /> Opening the example map…</p>;
}

export function TrialWorkspace() {
  const { projectId, pageId } = useParams<{ projectId: string; pageId?: string }>();
  return <Workspace ds={trial} projectId={projectId} pageId={pageId} nav={useNav("/try")} />;
}

const hasTrial = () => {
  try {
    return trial.started();
  } catch {
    return false; // storage blocked: nothing to move
  }
};

/** On the projects screen of someone who tried Graphnest here before signing up. */
export function TrialReminder() {
  const show = useSyncExternalStore(() => () => {}, hasTrial, () => false);
  if (!show) return null;
  return (
    <div className={s.bar} role="note">
      <span>There&apos;s a trial map in this browser that isn&apos;t in your account yet.</span>
      <Link href={SAVE_HREF}>Move it here</Link>
    </div>
  );
}

// One move at a time, however often the page renders: a second run would copy the same map twice.
let moving: Promise<string | null> | null = null;

async function moveAll(): Promise<string | null> {
  let last: string | null = null;
  // Oldest first, so the account lists them in the same order and the latest one opens.
  for (const p of (await trial.listProjects()).reverse()) last = await moveProject(trial, httpDataSource, p.id);
  return last;
}

export function SaveTrial() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let left = false;
    moving ??= moveAll().finally(() => (moving = null));
    moving.then(
      (id) => !left && router.replace(id ? `/app/p/${id}` : "/app"),
      (e) => !left && setError(messageOf(e)),
    );
    return () => {
      left = true;
    };
  }, [router, attempt]);
  if (!error) return <p className={s.message} role="status"><span className={ui.spinner} aria-hidden="true" /> Moving your map to your account…</p>;
  return (
    <div className={s.message} role="alert">
      <h1>We couldn&apos;t move your map</h1>
      <p><Message text={error} /></p>
      <p>It&apos;s still safe in this browser.</p>
      <button type="button" onClick={() => {
        setError(null);
        setAttempt(attempt + 1);
      }}>Try again</button>
      <Link href="/app">Go to your projects</Link>
    </div>
  );
}
