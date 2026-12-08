import ui from "./ui.module.css";

/**
 * Inline name field: Enter saves, Escape cancels, a click elsewhere saves. On Enter/Escape focus goes back to
 * the first link or button in the same parent (the thing that replaced the field), so keyboard users keep their place.
 */
export function RenameInput({ name, label, className, onDone }: { name: string; label: string; className?: string; onDone(name: string): void }) {
  return (
    <input className={`${ui.input} ${className ?? ""}`} defaultValue={name} autoFocus maxLength={120} aria-label={label}
      onFocus={(e) => e.currentTarget.select()}
      onBlur={(e) => onDone(e.currentTarget.value.trim())}
      onKeyDown={(e) => {
        if (e.key !== "Enter" && e.key !== "Escape") return;
        e.preventDefault();
        e.stopPropagation();
        if (e.key === "Escape") e.currentTarget.value = name;
        const host = e.currentTarget.parentElement;
        e.currentTarget.blur();
        requestAnimationFrame(() => host?.querySelector<HTMLElement>("a, button")?.focus());
      }} />
  );
}
