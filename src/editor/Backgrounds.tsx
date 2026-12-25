import { backgroundColour } from "@/core/style";
import type { Background } from "@/core/types";
import { ColourInput } from "./ColourInput";
import { useEditor, useEditorStore } from "./store";
import sh from "./shell.module.css";

const KINDS: { kind: Background["kind"]; label: string }[] = [
  { kind: "dots", label: "Dotted" },
  { kind: "grid", label: "Grid" },
  { kind: "light", label: "Light" },
  { kind: "dark", label: "Dark" },
];

/** The page's background: in the top bar when there's room, and always in the page settings. */
export function Backgrounds({ className = "" }: { className?: string }) {
  const store = useEditorStore();
  const bg = useEditor((st) => st.page.background);
  const set = (b: Background, save = true) => store.getState().updatePage({ background: b }, { save });
  return (
    <div className={`${sh.backgrounds} ${className}`} role="group" aria-label="Background">
      {KINDS.map((b) => (
        <button key={b.kind} type="button" className={sh.bgSwatch} data-kind={b.kind} aria-pressed={bg.kind === b.kind}
          aria-label={`${b.label} background`} title={`${b.label} background`}
          style={{ backgroundColor: backgroundColour({ kind: b.kind }) }} onClick={() => set({ ...bg, kind: b.kind })} />
      ))}
      <label className={sh.bgSwatch} data-kind="custom" data-pressed={bg.kind === "custom"} title="Custom colour"
        style={{ backgroundColor: backgroundColour({ kind: "custom", colour: bg.colour }) }}>
        <ColourInput label="Custom background colour" value={backgroundColour({ kind: "custom", colour: bg.colour })}
          onLive={(colour) => set({ kind: "custom", colour }, false)} onCommit={(colour) => set({ kind: "custom", colour })} />
      </label>
    </div>
  );
}
