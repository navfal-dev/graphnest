"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import ui from "@/editor/ui.module.css";
import { authClient, authMessage } from "./auth-client";
import { AuthCard } from "./AuthCard";
import s from "./AuthForm.module.css";

export function ForgotForm({ emailEnabled }: { emailEnabled: boolean }) {
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email"));
    setState("busy");
    setError(null);
    const { error } = await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
    setState(error ? "idle" : "sent");
    if (error) setError(authMessage(error));
  }

  return (
    <AuthCard title="Reset your password">
      {state === "sent" ? (
        <>
          <p className={s.text} role="status">
            If there&apos;s an account with that email, a link to choose a new password is on its way. It works for one hour.
            {!emailEnabled && " This server isn't set up to send email, so the link is in its log: ask the person who runs it."}
          </p>
          <button type="button" className={s.again} onClick={() => setState("idle")}>Nothing arrived? Try again</button>
        </>
      ) : (
        <form className={s.form} onSubmit={submit}>
          <p className={s.text}>Enter the email you signed up with and we&apos;ll send you a link to choose a new password.</p>
          <label className={s.field}>
            Email
            <input name="email" type="email" required autoComplete="email" />
          </label>
          {error && <p className={s.error} role="alert">{error}</p>}
          <button className={s.submit} disabled={state === "busy"}>{state === "busy" ? <><span className={ui.spinner} aria-hidden="true" /> Sending…</> : "Send the link"}</button>
        </form>
      )}
      <p className={s.switch}><Link href="/login">Back to log in</Link></p>
    </AuthCard>
  );
}
