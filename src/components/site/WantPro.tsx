"use client";

import { useRef, useState, type FormEvent } from "react";
import form from "@/components/AuthForm.module.css";
import ui from "@/editor/ui.module.css";
import s from "./site.module.css";

/** Puts someone on the list for Pro: in one press when they're signed in, by asking for their email address otherwise. */
export function WantPro() {
  const ref = useRef<HTMLDialogElement>(null);
  const [ask, setAsk] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  async function send(email?: string) {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/auth/pro-interest", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email }),
    }).catch(() => null);
    const data: { email: string } | null = res?.ok ? await res.json().catch(() => null) : null;
    setBusy(false);
    if (data) setSaved(data.email);
    else if (res?.status === 400 && !email) setAsk(true); // the session had ended
    else {
      setError(!res ? "We couldn't reach Graphnest. Check your connection and try again."
        : res.status === 400 ? "That email address doesn't look right. Check it and try again."
        : res.status === 429 ? "Too many tries. Please try again in an hour."
        : "Something went wrong. Please try again.");
    }
    if (!ref.current!.open) ref.current!.showModal();
  }

  function open() {
    if (!saved && document.documentElement.hasAttribute("data-signed-in")) {
      setAsk(false);
      return send();
    }
    ref.current!.showModal();
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    send(ask ? String(new FormData(e.currentTarget).get("email")) : undefined);
  }

  const close = () => ref.current!.close();
  return (
    <div>
      <button type="button" className={`${s.cta} ${s.secondary} ${s.big}`} disabled={busy} onClick={open}>
        {busy && <span className={ui.spinner} aria-hidden="true" />}{busy ? "Sending…" : saved ? "You're on the list" : "I want Pro"}
      </button>
      <dialog ref={ref} className={ui.dialog} aria-labelledby="want-pro" aria-describedby="want-pro-text"
        onCancel={(e) => busy && e.preventDefault()} onClick={(e) => e.target === e.currentTarget && !busy && close()}>
        <form className={ui.dialogBody} onSubmit={submit}>
          <h2 id="want-pro">{saved ? "Thanks, you're on the list" : "Want Pro?"}</h2>
          <p id="want-pro-text" aria-live="polite">
            {saved
              ? <>We&apos;ll build the features and storage Pro needs, and get back to you soon at <b>{saved}</b>. You haven&apos;t been charged.</>
              : "Pro isn't ready yet. If you'd pay for it, tell us: we'll build the features and storage it needs and get back to you soon. You won't be charged."}
          </p>
          {!saved && ask && (
            <label className={`${form.field} ${s.ask}`}>
              Email
              <input name="email" type="email" required autoComplete="email" maxLength={254} />
            </label>
          )}
          {!saved && error && <p className={ui.dialogError} role="alert">{error}</p>}
          <div className={ui.dialogActions}>
            {saved ? <button key="done" type="button" autoFocus className={`${ui.button} ${ui.primary}`} onClick={close}>Done</button> : (
              <>
                <button type="button" className={ui.button} disabled={busy} onClick={close}>Cancel</button>
                <button className={`${ui.button} ${ui.primary}`} disabled={busy}>
                  {busy && <span className={ui.spinner} aria-hidden="true" />}{busy ? "Sending…" : ask ? "Tell me when it's ready" : "Try again"}
                </button>
              </>
            )}
          </div>
        </form>
      </dialog>
    </div>
  );
}
