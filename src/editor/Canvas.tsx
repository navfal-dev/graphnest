import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Point } from "@/core/geometry";
import { backgroundColour, rgba, themeFor, ZOOM, zoomLevel } from "@/core/style";
import type { Background, Viewport } from "@/core/types";
import { addCanvasNote, addLink, addNodeAt, addNoteForSelection, fitToScreen, matchesSearch, zoomStep, zoomTo } from "./actions";
import { layout, Registry } from "./layout";
import { Minimap } from "./Minimap";
import { isTyping } from "./shortcuts";
import { useEditor, useEditorStore, type Tool } from "./store";
import { useMedia } from "./use-media";
import { fitViewport, isVisible, pinchViewport, scrollViewport, toWorld, worldTransform, type Size } from "./viewport";
import { World, type WorldHandlers } from "./World";
import s from "./canvas.module.css";

type Gesture =
  | { kind: "pan"; sx: number; sy: number; v: Viewport; moved: boolean; click: Tool | null }
  | { kind: "drag"; sx: number; sy: number; start: Map<string, Point>; moved: boolean; clicked?: string }
  | { kind: "note"; sx: number; sy: number; id: string; start: Point; moved: boolean }
  | { kind: "box"; sx: number; sy: number; base: string[] }
  | { kind: "connect"; from: string }
  | { kind: "pinch"; v: Viewport; from: [Point, Point] };

/** A press that moves less than this is a click. Fingers wobble more than a mouse. */
const dragThreshold = (e: React.PointerEvent) => (e.pointerType === "touch" ? 8 : 3);
const now = () => performance.now() / 1000;

export function Canvas() {
  const store = useEditorStore();
  const graph = useEditor((st) => st.graph);
  const selection = useEditor((st) => st.selection);
  const viewport = useEditor((st) => st.viewport);
  const animate = useEditor((st) => st.animateViewport);
  const size = useEditor((st) => st.canvasSize);
  const tool = useEditor((st) => st.tool);
  const background = useEditor((st) => st.page.background);
  const settings = useEditor((st) => st.page.graphSettings);
  const search = useEditor((st) => st.search);

  const ref = useRef<HTMLDivElement>(null);
  const [reg] = useState(() => new Registry());
  const [popDelay] = useState(() => new Map(Object.keys(store.getState().graph.nodes).map((id, i) => [id, Math.min(i * 70, 1400)])));
  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [connectLine, setConnectLine] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const [panning, setPanning] = useState(false);
  const [spaceHeld, setSpaceHeld] = useState(false);

  const reduced = useMedia("(prefers-reduced-motion: reduce)", true);
  const drift = settings.drift && !reduced;
  const level = zoomLevel(viewport.zoom);
  const light = themeFor(background) === "light";
  const matches = useMemo(() => matchesSearch(graph, search), [graph, search]);
  const ls = 1 / Math.min(1, viewport.zoom);

  // Size, then fit pages that were never framed.
  useLayoutEffect(() => {
    const el = ref.current!;
    const measure = () => {
      const st = store.getState();
      const size = { w: el.clientWidth, h: el.clientHeight };
      st.setCanvasSize(size);
      // Opening the settings or a phone's keyboard makes the canvas smaller: keep the node being edited in sight.
      const n = st.selection.kind === "nodes" && st.selection.ids.length === 1 ? st.graph.nodes[st.selection.ids[0]] : undefined;
      if (n && isVisible(st.viewport, st.canvasSize, n, 0) && !isVisible(st.viewport, size, n)) st.setViewport({ ...st.viewport, x: n.x, y: n.y }, true);
    };
    measure();
    const st = store.getState();
    const v = st.page.viewport;
    if (v.x === 0 && v.y === 0 && v.zoom === 1 && Object.keys(st.graph.nodes).length) {
      const fit = fitViewport(st.graph, st.canvasSize);
      // Fitted to a phone, most maps are only dots: start close enough to read the names, in the middle.
      st.setViewport(st.canvasSize.w < 600 ? { ...fit, zoom: Math.max(fit.zoom, 0.7) } : fit);
    }
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [store]);

  // Positions: after every render, plus every frame while drifting (or once per store change when not).
  useLayoutEffect(() => layout(reg, store.getState(), drift ? now() : null, true));
  useEffect(() => {
    let raf = 0;
    if (drift) {
      const tick = () => {
        layout(reg, store.getState(), now());
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(raf);
    }
    const unsubscribe = store.subscribe(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => layout(reg, store.getState(), null));
    });
    return () => {
      unsubscribe();
      cancelAnimationFrame(raf);
    };
  }, [drift, reg, store]);

  // Two fingers or the wheel move the view, a pinch zooms. React's onWheel is passive, so it can't preventDefault.
  useEffect(() => {
    const el = ref.current!;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const st = store.getState();
      const r = el.getBoundingClientRect();
      st.setViewport(scrollViewport(st.viewport, st.canvasSize, e, { x: e.clientX - r.left, y: e.clientY - r.top }));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [store]);

  const ctl = useMemo(() => {
    // Pointer state between events; never read during render.
    const m = { gesture: null as Gesture | null, downOnEmpty: false, space: false, fingers: new Map<number, Point>() };

    const el = () => ref.current!;
    const canvasPoint = (e: { clientX: number; clientY: number }) => {
      const r = el().getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const twoFingers = () => [...m.fingers.values()].slice(0, 2) as [Point, Point];
    const worldPoint = (e: { clientX: number; clientY: number }) => {
      const st = store.getState();
      const p = canvasPoint(e);
      return toWorld(st.viewport, st.canvasSize, p.x, p.y);
    };
    const begin = (g: Gesture) => {
      m.gesture = g;
      if (!(document.activeElement instanceof HTMLElement && el().contains(document.activeElement))) el().focus({ preventScroll: true });
    };
    const startPan = (e: React.PointerEvent, click: Tool | null) => {
      begin({ kind: "pan", sx: e.clientX, sy: e.clientY, v: store.getState().viewport, moved: false, click });
    };
    const startDrag = (e: React.PointerEvent, ids: string[], clicked?: string) => {
      const g = store.getState().graph;
      const start = new Map(ids.filter((id) => g.nodes[id]).map((id) => [id, { x: g.nodes[id].x, y: g.nodes[id].y }]));
      begin({ kind: "drag", sx: e.clientX, sy: e.clientY, start, moved: false, clicked });
    };
    /** Shared start of a press on a canvas item. Returns false when the press pans instead. */
    const itemDown = (e: React.PointerEvent) => {
      e.stopPropagation();
      m.downOnEmpty = false;
      if (e.button === 1 || (e.button === 0 && m.space)) {
        startPan(e, null);
        return false;
      }
      return e.button === 0;
    };
    const reset = () => {
      m.gesture = null;
      setBox(null);
      setConnectLine(null);
      setPanning(false);
      if (Object.keys(store.getState().live).length) store.getState().setLive({});
    };

    const handlers: WorldHandlers = {
      onNodeDown(id, e) {
        if (!itemDown(e)) return;
        const st = store.getState();
        if (st.tool === "connect") return begin({ kind: "connect", from: id });
        if (st.tool === "note") {
          st.select({ kind: "nodes", ids: [id] });
          addNoteForSelection(store);
          return st.setTool("select");
        }
        const cur = st.selection.kind === "nodes" ? st.selection.ids : [];
        if (e.shiftKey) {
          const ids = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
          st.select(ids.length ? { kind: "nodes", ids } : { kind: "none" });
          if (ids.includes(id)) startDrag(e, ids);
          return;
        }
        if (!cur.includes(id)) st.select({ kind: "nodes", ids: [id] });
        // Pressing one node of a multi-selection drags them all; a plain click narrows to that node.
        startDrag(e, cur.includes(id) ? cur : [id], cur.includes(id) && cur.length > 1 ? id : undefined);
      },
      onGroupDown(id, e) {
        if (!itemDown(e)) return;
        const st = store.getState();
        st.select({ kind: "group", id });
        if (st.tool === "note") {
          addNoteForSelection(store);
          return st.setTool("select");
        }
        startDrag(e, Object.values(st.graph.nodes).filter((n) => n.groupId === id).map((n) => n.id));
      },
      onLinkDown(id, e) {
        if (itemDown(e)) store.getState().select({ kind: "link", id });
      },
      onNoteDown(id, e) {
        if (!itemDown(e)) return;
        const st = store.getState();
        const note = st.graph.notes[id];
        st.select({ kind: "note", id });
        begin({ kind: "note", sx: e.clientX, sy: e.clientY, id, start: { x: note.x, y: note.y }, moved: false });
      },
      onNoteText(id, text) {
        store.getState().commit([{ type: "updateNote", id, patch: { text } }]);
      },
      onKeySelect(sel) {
        store.getState().select(sel);
      },
    };

    return {
      handlers,

      /** Before nodes and notes see it: a second finger turns whatever the first one was doing into moving and zooming the view. */
      onPointerDownCapture(e: React.PointerEvent) {
        if (e.pointerType !== "touch") return;
        if (e.isPrimary) m.fingers.clear();
        m.fingers.set(e.pointerId, canvasPoint(e));
        if (m.fingers.size < 2) return;
        e.stopPropagation();
        if (m.fingers.size > 2) return;
        reset();
        m.gesture = { kind: "pinch", v: store.getState().viewport, from: twoFingers() };
      },

      onPointerDown(e: React.PointerEvent) {
        m.downOnEmpty = e.target === e.currentTarget;
        if (!m.downOnEmpty || (e.button !== 0 && e.button !== 1)) return;
        const st = store.getState();
        if (e.button === 0 && e.shiftKey && !m.space && st.tool === "select") {
          begin({ kind: "box", sx: e.clientX, sy: e.clientY, base: st.selection.kind === "nodes" ? st.selection.ids : [] });
          return;
        }
        startPan(e, e.button === 0 && !m.space ? st.tool : null);
      },

      onPointerMove(e: React.PointerEvent) {
        if (m.fingers.has(e.pointerId)) m.fingers.set(e.pointerId, canvasPoint(e));
        const g = m.gesture;
        if (!g) return;
        const st = store.getState();
        if (g.kind === "pinch") return st.setViewport(pinchViewport(g.v, st.canvasSize, g.from, twoFingers()));
        // Capture only once it's a drag: capturing on press would send the click and double-click to the canvas
        // instead of the note or node under the pointer.
        const capture = () => el().hasPointerCapture(e.pointerId) || el().setPointerCapture(e.pointerId);
        if (g.kind === "connect" || g.kind === "box") capture();
        if (g.kind === "connect") {
          const from = st.graph.nodes[g.from];
          const to = worldPoint(e);
          if (from) setConnectLine({ x1: from.x, y1: from.y, x2: to.x, y2: to.y });
          return;
        }
        const dx = e.clientX - g.sx, dy = e.clientY - g.sy;
        if (g.kind === "box") {
          const r = el().getBoundingClientRect();
          const rect = { x: Math.min(e.clientX, g.sx) - r.left, y: Math.min(e.clientY, g.sy) - r.top, w: Math.abs(dx), h: Math.abs(dy) };
          setBox(rect);
          const a = toWorld(st.viewport, st.canvasSize, rect.x, rect.y);
          const b = toWorld(st.viewport, st.canvasSize, rect.x + rect.w, rect.y + rect.h);
          const inside = Object.values(st.graph.nodes).filter((n) => n.x >= a.x && n.x <= b.x && n.y >= a.y && n.y <= b.y).map((n) => n.id);
          const ids = [...new Set([...g.base, ...inside])];
          st.select(ids.length ? { kind: "nodes", ids } : { kind: "none" });
          return;
        }
        if (!g.moved && Math.hypot(dx, dy) < dragThreshold(e)) return;
        g.moved = true;
        capture();
        const z = st.viewport.zoom;
        if (g.kind === "pan") {
          setPanning(true);
          st.setViewport({ ...g.v, x: g.v.x - dx / g.v.zoom, y: g.v.y - dy / g.v.zoom });
        } else if (g.kind === "drag") {
          const live: Record<string, Point> = {};
          for (const [id, p] of g.start) live[id] = { x: p.x + dx / z, y: p.y + dy / z };
          st.setLive(live);
        } else {
          st.setLive({ [g.id]: { x: g.start.x + dx / z, y: g.start.y + dy / z } });
        }
      },

      onPointerUp(e: React.PointerEvent) {
        m.fingers.delete(e.pointerId);
        const g = m.gesture;
        if (!g) return;
        const st = store.getState();
        if (g.kind === "pan" && !g.moved && g.click) {
          if (g.click === "node") addNodeAt(store, worldPoint(e));
          else if (g.click === "note") addCanvasNote(store, worldPoint(e));
          else st.select({ kind: "none" });
        } else if (g.kind === "drag" && g.moved) {
          const moves = [...g.start.keys()].filter((id) => st.live[id]).map((id) => ({ id, x: Math.round(st.live[id].x), y: Math.round(st.live[id].y) }));
          st.commit([{ type: "moveNodes", moves }]);
        } else if (g.kind === "drag" && g.clicked) {
          st.select({ kind: "nodes", ids: [g.clicked] });
        } else if (g.kind === "note" && g.moved && st.live[g.id]) {
          const p = st.live[g.id];
          st.commit([{ type: "updateNote", id: g.id, patch: { x: Math.round(p.x), y: Math.round(p.y) } }]);
        } else if (g.kind === "connect") {
          const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-node-id]");
          const target = hit?.dataset.nodeId;
          if (target && target !== g.from) addLink(store, g.from, target);
          // Released on the same node: a plain click, which selects it (so Tab can grow from it).
          else if (target === g.from) st.select({ kind: "nodes", ids: [g.from] });
        }
        reset();
      },

      onPointerCancel(e: React.PointerEvent) {
        m.fingers.delete(e.pointerId);
        reset();
      },

      onDoubleClick(e: React.MouseEvent) {
        if (m.downOnEmpty && e.target === e.currentTarget) addNodeAt(store, worldPoint(e));
      },

      onKeyDown(e: React.KeyboardEvent) {
        if (e.code !== "Space" || isTyping(e.target)) return;
        e.preventDefault();
        m.space = true;
        setSpaceHeld(true);
      },

      onKeyUp(e: React.KeyboardEvent) {
        if (e.code !== "Space") return;
        m.space = false;
        setSpaceHeld(false);
      },

      onBlur() {
        m.space = false;
        setSpaceHeld(false);
      },

      /** Tabbing to an off-screen node brings it into view. */
      onFocus(e: React.FocusEvent) {
        const id = (e.target as HTMLElement).dataset?.nodeId;
        const st = store.getState();
        const n = id ? st.graph.nodes[id] : undefined;
        if (!n) return;
        if (!isVisible(st.viewport, st.canvasSize, n)) st.setViewport({ ...st.viewport, x: n.x, y: n.y }, true);
      },
    };
  }, [store]);

  const worldStyle = {
    transform: worldTransform(viewport, size),
    "--ls": ls,
  } as React.CSSProperties;

  return (
    <div className={s.stage}>
      <div
        ref={ref}
        className={s.canvas}
        tabIndex={-1}
        data-canvas
        data-tool={tool}
        data-panning={panning || spaceHeld}
        data-animate={animate}
        style={backgroundStyle(background, viewport, size, light)}
        onPointerDownCapture={ctl.onPointerDownCapture}
        onPointerDown={ctl.onPointerDown}
        onPointerMove={ctl.onPointerMove}
        onPointerUp={ctl.onPointerUp}
        onPointerCancel={ctl.onPointerCancel}
        onDoubleClick={ctl.onDoubleClick}
        onKeyDown={ctl.onKeyDown}
        onKeyUp={ctl.onKeyUp}
        onBlur={ctl.onBlur}
        onFocus={ctl.onFocus}
      >
        <div className={s.world} data-level={level} data-animate={animate} style={worldStyle}>
          <World graph={graph} reg={reg} selection={selection} light={light} showWeights={settings.showWeights}
            matches={matches} popDelay={popDelay} connectLine={connectLine} {...ctl.handlers} />
        </div>
      </div>
      {box && <div className={s.box} style={{ left: box.x, top: box.y, width: box.w, height: box.h }} />}
      {!Object.keys(graph.nodes).length && <EmptyState />}
      <ZoomControl />
      <Minimap />
    </div>
  );
}

const MODES = {
  detail: "Detail · images & text",
  compact: "Compact · shapes & images",
  overview: "Overview · colours only",
} as const;

function ZoomControl() {
  const store = useEditorStore();
  const zoom = useEditor((st) => st.viewport.zoom);
  return (
    <div className={s.zoom} role="group" aria-label="Zoom">
      <button type="button" aria-label="Zoom out" disabled={zoom <= ZOOM.min + 0.001} onClick={() => zoomStep(store, -1)}>
        <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
      </button>
      <button type="button" className={s.zoomValue} aria-label={`Zoom ${Math.round(zoom * 100)}%, reset to 100%`} onClick={() => zoomTo(store, 1)}>
        {Math.round(zoom * 100)}%
      </button>
      <button type="button" aria-label="Zoom in" disabled={zoom >= ZOOM.max - 0.001} onClick={() => zoomStep(store, 1)}>
        <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M12 5v14" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
      </button>
      <button type="button" aria-label="Zoom to fit (Shift+1)" title="Zoom to fit (Shift+1)" onClick={() => fitToScreen(store)}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
        </svg>
      </button>
      <span className={s.zoomMode}>{MODES[zoomLevel(zoom)]}</span>
    </div>
  );
}

function EmptyState() {
  const store = useEditorStore();
  const add = () => {
    const st = store.getState();
    addNodeAt(store, { x: st.viewport.x, y: st.viewport.y });
  };
  return (
    <div className={s.empty}>
      <button type="button" className={s.emptyPlus} tabIndex={-1} aria-hidden="true" onClick={add}>
        <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
      </button>
      <h2>An empty canvas for a new topic</h2>
      <p>Add a person, a company or an idea, then connect it to the next one. Double-click anywhere to add a node.</p>
      <button type="button" className={s.emptyButton} onClick={add}>Add first node</button>
    </div>
  );
}

function backgroundStyle(bg: Background, v: Viewport, size: Size, light: boolean): React.CSSProperties {
  const style: React.CSSProperties = { backgroundColor: backgroundColour(bg) };
  if (bg.kind !== "dots" && bg.kind !== "grid") return style;
  const base = bg.spacing ?? (bg.kind === "dots" ? 22 : 32);
  // Spacing follows zoom, doubling when it gets too dense, like a map's grid.
  let sp = bg.scalesWithZoom === false ? base : base * v.zoom;
  while (sp < base * 0.6) sp *= 2;
  const strength = bg.strength ?? (bg.kind === "dots" ? (light ? 0.18 : 0.11) : light ? 0.07 : 0.045);
  const ink = rgba(light ? "#000000" : "#FFFFFF", strength);
  const ox = size.w / 2 - v.x * v.zoom, oy = size.h / 2 - v.y * v.zoom;
  if (bg.kind === "dots") {
    style.backgroundImage = `radial-gradient(circle, ${ink} 1px, transparent 1.4px)`;
    style.backgroundPosition = `${ox - sp / 2}px ${oy - sp / 2}px`;
  } else {
    style.backgroundImage = `linear-gradient(${ink} 1px, transparent 1px), linear-gradient(90deg, ${ink} 1px, transparent 1px)`;
    style.backgroundPosition = `${ox}px ${oy}px`;
  }
  style.backgroundSize = `${sp}px ${sp}px`;
  return style;
}
