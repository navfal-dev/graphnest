"use client";

import { useEffect, useState } from "react";
import { httpDataSource } from "@/data-source/http";
import { Icon } from "@/editor/Icon";
import ui from "@/editor/ui.module.css";
import { GITHUB } from "./site/links";
import s from "./StarPrompt.module.css";

const KEY = "graphnest:star"; // "asked", or how many half-minutes of use so far
const ENOUGH = 10; // half-minutes with a press, key or scroll in them: 5 minutes of real use, however many visits that takes

const read = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return "asked"; // storage blocked: it can't count, so it doesn't ask
  }
};

/** Asks for a GitHub star once per account, ever: the account remembers it, so another browser doesn't ask again. */
export function StarPrompt() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (read() === "asked") return;
    let used = false;
    const use = () => {
      used = true;
    };
    const events = ["pointerdown", "keydown", "wheel"];
    for (const e of events) addEventListener(e, use, { capture: true, passive: true });
    const stop = () => {
      clearInterval(timer);
      for (const e of events) removeEventListener(e, use, { capture: true });
    };
    const timer = setInterval(async () => {
      const before = read();
      if (before === "asked") return stop(); // another tab asked
      if (!used) return;
      used = false;
      try {
        const count = Number(before) + 1;
        localStorage.setItem(KEY, String(count));
        if (count < ENOUGH) return;
        const { ui: known } = await httpDataSource.getPreferences();
        if (!known.starAsked) await httpDataSource.updatePreferences({ ui: { starAsked: true } });
        localStorage.setItem(KEY, "asked");
        stop();
        if (!known.starAsked) setShow(true);
      } catch { /* offline: the next half-minute tries again */ }
    }, 30_000);
    return stop;
  }, []);

  return (
    <div role="status">
      {show && (
        <section className={s.prompt} aria-labelledby="star-title">
          <h2 id="star-title">Enjoying Graphnest?</h2>
          <p>It&apos;s free and open source. A star on GitHub helps other people find it. We&apos;ll only ask this once.</p>
          <div className={ui.dialogActions}>
            <button type="button" className={ui.button} onClick={() => setShow(false)}>No thanks</button>
            <a href={GITHUB} target="_blank" rel="noreferrer" className={`${ui.button} ${ui.primary}`} onClick={() => setShow(false)}>
              <Icon name="star" size={16} /> Star on GitHub
            </a>
          </div>
        </section>
      )}
    </div>
  );
}
