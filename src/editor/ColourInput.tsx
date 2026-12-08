import { useEffect, useRef } from "react";

/**
 * A native colour picker. `onLive` runs while the user drags (React's onChange fires on every move);
 * `onCommit` runs once when the picker closes, from the native `change` event.
 */
export function ColourInput({ value, onLive, onCommit, label }: { value: string; onLive(c: string): void; onCommit(c: string): void; label: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const commit = useRef(onCommit);
  useEffect(() => {
    commit.current = onCommit;
  });
  useEffect(() => {
    const el = ref.current!;
    const onChange = () => commit.current(el.value);
    el.addEventListener("change", onChange);
    return () => el.removeEventListener("change", onChange);
  }, []);
  return <input ref={ref} type="color" value={value} aria-label={label} onChange={(e) => onLive(e.target.value)} />;
}
