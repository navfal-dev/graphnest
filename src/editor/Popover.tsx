import { useEffect, useRef } from "react";
import ui from "./ui.module.css";

/**
 * A small popup list of buttons or links. It closes on Escape or a press outside, and returns focus to
 * where it was. Plain buttons rather than role="menu", so Tab and Enter work without arrow-key handling.
 */
export function Popover(p: {
  onClose(): void;
  /** Presses on this element (the button that opened it) don't count as outside. */
  trigger?: React.RefObject<HTMLElement | null>;
  style?: React.CSSProperties;
  label: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const onClose = useRef(p.onClose);
  useEffect(() => {
    onClose.current = p.onClose;
  });
  const trigger = p.trigger;

  useEffect(() => {
    const el = ref.current!;
    const back = document.activeElement as HTMLElement | null;
    el.querySelector<HTMLElement>("button:not(:disabled), a, input")?.focus();
    const down = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!el.contains(t) && !trigger?.current?.contains(t)) onClose.current();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      e.preventDefault(); // inside a dialog, Escape would close that too
      onClose.current();
      back?.focus();
    };
    document.addEventListener("pointerdown", down, true);
    el.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down, true);
      el.removeEventListener("keydown", key);
    };
  }, [trigger]);

  return (
    <div ref={ref} className={ui.menu} style={p.style} role="dialog" aria-label={p.label}>
      {p.children}
    </div>
  );
}
