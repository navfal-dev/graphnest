"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import ui from "@/editor/ui.module.css";
import { authClient, authMessage } from "./auth-client";
import { AuthCard } from "./AuthCard";
import { safeNext } from "./safe-next";
import s from "./AuthForm.module.css";

/** What Google sign-in says when it comes back without signing in (`?error=`). */
function googleError(code: string | null, resetEnabled: boolean): string | null {
  if (!code) return null;
  if (code === "account_not_linked") return `There's already an account with this email. Log in with its password${resetEnabled ? ", or reset the password if you don't have it" : ""}.`;
  if (code === "access_denied") return "Google sign-in was cancelled.";
  return "Google sign-in didn't work. Please try again.";
}

export function AuthForm({ mode, googleEnabled, resetEnabled = false }: { mode: "login" | "signup"; googleEnabled: boolean; resetEnabled?: boolean }) {
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [error, setError] = useState<string | null>(googleError(params.get("error"), resetEnabled));
  const [busy, setBusy] = useState<"form" | "google" | null>(null);
  // Coming back from Google with the Back button can show this page as it was left, still waiting.
  useEffect(() => {
    const back = (e: PageTransitionEvent) => e.persisted && setBusy(null);
    window.addEventListener("pageshow", back);
    return () => window.removeEventListener("pageshow", back);
  }, []);
  const signup = mode === "signup";

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email")), password = String(f.get("password"));
    setBusy("form");
    setError(null);
    const { error } = signup
      ? await authClient.signUp.email({ email, password, name: String(f.get("name")), callbackURL: "/app" })
      : await authClient.signIn.email({ email, password });
    // A full load, so pages kept in memory from before (and the password typed here) are gone.
    if (!error) return location.replace(next);
    setBusy(null);
    if (!signup && error.status === 401) setError("Email or password is incorrect.");
    else if (error.code === "USER_ALREADY_EXISTS" || error.status === 422) setError("An account with this email already exists. Try logging in.");
    else setError(authMessage(error));
  }

  async function google() {
    setBusy("google");
    setError(null);
    const { error } = await authClient.signIn.social({ provider: "google", callbackURL: next, errorCallbackURL: `/login?next=${encodeURIComponent(next)}` });
    if (!error) return; // the browser is on its way to Google
    setBusy(null);
    setError(authMessage(error));
  }

  return (
    <AuthCard title={signup ? "Create your account" : "Welcome back"}>
      {googleEnabled && (
        <>
          <button className={s.google} type="button" disabled={busy !== null} onClick={google}>
            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.3-.4-3.5z" />
              <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
              <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
              <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.2-.1-2.3-.4-3.5z" />
            </svg>
            {busy === "google" ? "Opening Google…" : "Continue with Google"}
          </button>
          <div className={s.or}><span>or</span></div>
        </>
      )}
      <form className={s.form} onSubmit={submit}>
        {signup && (
          <label className={s.field}>
            Name
            <input name="name" required autoComplete="name" maxLength={100} />
          </label>
        )}
        <label className={s.field}>
          Email
          <input name="email" type="email" required autoComplete="email" />
        </label>
        <label className={s.field}>
          Password
          <input name="password" type="password" required minLength={8} maxLength={128} autoComplete={signup ? "new-password" : "current-password"} />
        </label>
        {!signup && resetEnabled && <Link href="/forgot-password" className={s.forgot}>Forgot your password?</Link>}
        {error && <p className={s.error} role="alert">{error}</p>}
        <button className={s.submit} disabled={busy !== null}>
          {busy === "form" ? <><span className={ui.spinner} aria-hidden="true" /> {signup ? "Creating your account…" : "Logging in…"}</> : signup ? "Create account" : "Log in"}
        </button>
      </form>
      <p className={s.switch}>
        {signup ? "Already have an account? " : "New to Graphnest? "}
        <Link href={`${signup ? "/login" : "/signup"}?next=${encodeURIComponent(next)}`}>{signup ? "Log in" : "Create an account"}</Link>
      </p>
      {signup && (
        <p className={s.switch}>
          By creating an account you agree to the <Link href="/terms">terms</Link> and <Link href="/privacy">privacy policy</Link>.
        </p>
      )}
    </AuthCard>
  );
}
