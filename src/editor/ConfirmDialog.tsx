"use client";

import { useEffect, useId, useRef, useState } from "react";
import ui from "./ui.module.css";

/**
 * Asks before something that can't be undone. `onConfirm` may take a while: the dialog shows that it's working, closes when it's
 * done, and stays open with the message when it fails. Escape and a press outside cancel; focus starts on Cancel.
 */
export function ConfirmDialog(p: { title: string; children: React.ReactNode; action: string; busyLabel: string; onConfirm(): Promise<void>; onClose(): void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const title = useId(), text = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => ref.current!.showModal(), []);

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await p.onConfirm();
      ref.current?.close();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
      setBusy(false);
    }
  };

  return (
    <dialog ref={ref} className={ui.dialog} aria-labelledby={title} aria-describedby={text} onClose={p.onClose}
      onCancel={(e) => busy && e.preventDefault()}
      onClick={(e) => e.target === e.currentTarget && !busy && e.currentTarget.close()}>
      <div className={ui.dialogBody}>
        <h2 id={title}>{p.title}</h2>
        <p id={text}>{p.children}</p>
        {error && <p className={ui.dialogError} role="alert">{error}</p>}
        <div className={ui.dialogActions}>
          <button type="button" className={ui.button} disabled={busy} onClick={() => ref.current!.close()}>Cancel</button>
          <button type="button" className={`${ui.button} ${ui.destroy}`} disabled={busy} onClick={confirm}>
            {busy && <span className={ui.spinner} aria-hidden="true" />}{busy ? p.busyLabel : p.action}
          </button>
        </div>
      </div>
    </dialog>
  );
}
