// Keyboard shortcuts, attached to the editor root element (not window) so a desktop app's native menu can own them later.
import type { StoreApi } from "zustand";
import { addConnectedNode, addNoteForSelection, deleteSelection, fitToScreen, groupSelection, nudge, zoomStep } from "./actions";
import type { EditorState } from "./store";

/** How this computer writes a shortcut: "⌘⇧Z" on Apple's, "Ctrl+Shift+Z" on others. */
export const keys = (apple: string) =>
  /Mac|iPhone|iPad/.test(navigator.userAgent) ? apple : apple.replace("⌘", "Ctrl+").replace("⇧", "Shift+");

export const isTyping = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

export function focusSearch(root: HTMLElement, store: StoreApi<EditorState>) {
  const st = store.getState();
  if (st.prefs.ui.sidebarOpen === false) st.updatePrefs({ ui: { ...st.prefs.ui, sidebarOpen: true } });
  requestAnimationFrame(() => root.querySelector<HTMLInputElement>("[data-search]")?.focus());
}

export function handleShortcut(store: StoreApi<EditorState>, e: React.KeyboardEvent, root: HTMLElement) {
  if (e.defaultPrevented) return;
  const st = store.getState();
  const mod = e.metaKey || e.ctrlKey;
  const key = e.key.toLowerCase();

  if (mod && key === "k") {
    e.preventDefault();
    return focusSearch(root, store);
  }
  // Inputs keep their own undo, arrows and Backspace. The sidebar's links and menus keep theirs too.
  if (isTyping(e.target) || (e.target as Element).closest("[data-sidebar]")) return;

  if (mod && key === "z") {
    e.preventDefault();
    return e.shiftKey ? st.redo() : st.undo();
  }
  if (mod && key === "y") {
    e.preventDefault();
    return st.redo();
  }
  if (mod || e.altKey) return;

  if (e.shiftKey && e.code === "Digit1") {
    e.preventDefault();
    return fitToScreen(store);
  }

  const inCanvas = !!(e.target as Element).closest("[data-canvas]");
  const step = e.shiftKey ? 10 : 1;
  const pan = 80 / st.viewport.zoom;
  const arrows: Record<string, [number, number]> = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] };

  if (key in arrows) {
    e.preventDefault();
    const [dx, dy] = arrows[key];
    // Arrows nudge the selection; with nothing selected they pan the canvas.
    if (st.selection.kind === "nodes") nudge(store, dx * step, dy * step);
    else st.setViewport({ ...st.viewport, x: st.viewport.x + dx * pan, y: st.viewport.y + dy * pan }, true);
    return;
  }

  switch (key) {
    case "v":
      return st.setTool("select");
    case "n":
      return st.setTool("node");
    case "c":
      return st.setTool("connect");
    case "g":
      return groupSelection(store);
    case "t":
      if (!addNoteForSelection(store)) st.setTool("note");
      return;
    case "delete":
    case "backspace":
      e.preventDefault();
      return deleteSelection(store);
    case "escape":
      st.select({ kind: "none" });
      st.setTool("select");
      return st.setSearch("");
    case "+":
    case "=":
      return zoomStep(store, 1);
    case "-":
      return zoomStep(store, -1);
    case "tab":
      // Connect tool: Tab grows the graph from the selected node. Elsewhere Tab moves focus as usual.
      if (inCanvas && st.tool === "connect" && st.selection.kind === "nodes" && st.selection.ids.length === 1) {
        e.preventDefault();
        addConnectedNode(store);
      }
      return;
  }
}
