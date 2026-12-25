"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ConfirmDialog } from "@/editor/ConfirmDialog";
import ui from "@/editor/ui.module.css";
import { authClient, authMessage } from "./auth-client";
import { AuthCard } from "./AuthCard";
import s from "./AuthForm.module.css";

/** Who is signed in, what they've stored, changing the password, and deleting the account. */
export function Account({ usage }: { usage: React.ReactNode }) {
  const router = useRouter();
  const [me, setMe] = useState<{ email: string; hasPassword: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let left = false;
    Promise.all([authClient.getSession(), authClient.listAccounts()]).then(([session, accounts]) => {
      if (left) return;
      const failed = session.error ?? (session.data && accounts.error);
      if (failed) setError(authMessage(failed));
      else if (!session.data) router.replace("/login?next=/app/account");
      else setMe({ email: session.data.user.email, hasPassword: Boolean(accounts.data?.some((a) => a.providerId === "credential")) });
    });
    return () => {
      left = true;
    };
  }, [router, attempt]);

  return (
    <AuthCard title="Account" inApp>
      {me ? <p className={s.text}>Signed in as <b>{me.email}</b></p>
        : error ? (
          <>
            <p className={s.error} role="alert">{error}</p>
            <button type="button" className={ui.button} onClick={() => {
              setError(null);
              setAttempt(attempt + 1);
            }}>Try again</button>
          </>
        ) : <p className={`${s.text} ${s.loading}`} role="status"><span className={ui.spinner} aria-hidden="true" /> Loading your account…</p>}
      <p className={s.switch}><Link href="/app">Back to projects</Link></p>
      {me && usage}
      {me?.hasPassword && <ChangePassword />}
      {me && <DeleteAccount hasPassword={me.hasPassword} />}
    </AuthCard>
  );
}

function ChangePassword() {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, f = new FormData(form);
    setState("busy");
    setError(null);
    const { error } = await authClient.changePassword({
      currentPassword: String(f.get("currentPassword")), newPassword: String(f.get("newPassword")), revokeOtherSessions: true,
    });
    setState(error ? "idle" : "done");
    if (!error) form.reset();
    else setError(error.code === "INVALID_PASSWORD" ? "Your current password isn't right." : authMessage(error));
  }

  return (
    <form className={`${s.form} ${s.part}`} onSubmit={submit}>
      <h2 className={s.subtitle}>Change password</h2>
      <label className={s.field}>
        Current password
        <input name="currentPassword" type="password" required autoComplete="current-password" />
      </label>
      <label className={s.field}>
        New password
        <input name="newPassword" type="password" required minLength={8} maxLength={128} autoComplete="new-password" />
        <small>At least 8 characters.</small>
      </label>
      {error && <p className={s.error} role="alert">{error}</p>}
      {state === "done" && <p className={s.text} role="status">Password changed. Your other devices have been signed out.</p>}
      <button className={s.submit} disabled={state === "busy"}>
        {state === "busy" ? <><span className={ui.spinner} aria-hidden="true" /> Changing…</> : "Change password"}
      </button>
    </form>
  );
}

function DeleteAccount({ hasPassword }: { hasPassword: boolean }) {
  const [asking, setAsking] = useState<{ password?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  function ask(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const password = String(new FormData(e.currentTarget).get("password") ?? "");
    setError(null);
    setAsking(password ? { password } : {});
  }

  async function remove() {
    const { error } = await authClient.deleteUser(asking!);
    if (!error) {
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full load, so nothing of the account stays in memory
      location.assign("/");
      return new Promise<void>(() => {}); // the dialog keeps saying "Deleting…" until the new page is there
    }
    if (error.code === "INVALID_PASSWORD") setError("That password isn't right.");
    else if (error.code === "SESSION_EXPIRED") setError("For your safety, sign out, log in again and then delete the account.");
    else throw new Error(authMessage(error));
  }

  return (
    <form className={`${s.form} ${s.part}`} onSubmit={ask}>
      <h2 className={s.subtitle}>Delete account</h2>
      <p className={s.text}>This erases your projects, pages, images and sign-in details from the server, right away and for good.</p>
      {hasPassword && (
        <label className={s.field}>
          Your password
          <input name="password" type="password" required autoComplete="current-password" />
        </label>
      )}
      {error && <p className={s.error} role="alert">{error}</p>}
      <button className={s.delete}>Delete my account</button>
      {asking && (
        <ConfirmDialog title="Delete your account?" action="Delete everything" busyLabel="Deleting…" onConfirm={remove} onClose={() => setAsking(null)}>
          Your projects, pages and images go with it. This can&apos;t be undone.
        </ConfirmDialog>
      )}
    </form>
  );
}
