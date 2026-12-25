"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import ui from "@/editor/ui.module.css";
import { authClient, authMessage } from "./auth-client";
import { AuthCard } from "./AuthCard";
import s from "./AuthForm.module.css";

/** Opened from the emailed link, with `?token=`, or `?error=` when the link is old or already used. */
export function ResetForm() {
  const token = useSearchParams().get("token");
  const [state, setState] = useState<"idle" | "busy" | "done" | "expired">(token ? "idle" : "expired");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const newPassword = String(new FormData(e.currentTarget).get("password"));
    setState("busy");
    setError(null);
    const { error } = await authClient.resetPassword({ newPassword, token: token! });
    if (!error) return setState("done");
    setState(error.code === "INVALID_TOKEN" ? "expired" : "idle");
    setError(authMessage(error));
  }

  if (state === "expired") {
    return (
      <AuthCard title="This link has expired">
        <p className={s.text}>Password links work once, for one hour.</p>
        <p className={s.switch}><Link href="/forgot-password">Send a new link</Link></p>
      </AuthCard>
    );
  }
  if (state === "done") {
    return (
      <AuthCard title="Password changed">
        <p className={s.text} role="status">You&apos;ve been signed out everywhere. Log in with your new password.</p>
        <p className={s.switch}><Link href="/login">Log in</Link></p>
      </AuthCard>
    );
  }
  return (
    <AuthCard title="Choose a new password">
      <form className={s.form} onSubmit={submit}>
        <label className={s.field}>
          New password
          <input name="password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" />
        </label>
        {error && <p className={s.error} role="alert">{error}</p>}
        <button className={s.submit} disabled={state === "busy"}>{state === "busy" ? <><span className={ui.spinner} aria-hidden="true" /> Saving…</> : "Save password"}</button>
      </form>
    </AuthCard>
  );
}
