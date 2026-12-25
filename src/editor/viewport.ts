import { boundsOf, type Point } from "@/core/geometry";
import { ZOOM } from "@/core/style";
import type { Graph, Viewport } from "@/core/types";

export interface Size {
  w: number;
  h: number;
}

// The viewport stores the world point at the canvas centre, so it doesn't depend on window size.
export const toWorld = (v: Viewport, size: Size, sx: number, sy: number): Point => ({
  x: (sx - size.w / 2) / v.zoom + v.x,
  y: (sy - size.h / 2) / v.zoom + v.y,
});

export const toScreen = (v: Viewport, size: Size, p: Point): Point => ({
  x: (p.x - v.x) * v.zoom + size.w / 2,
  y: (p.y - v.y) * v.zoom + size.h / 2,
});

/** Whether a point is on the canvas, and not right at its edge. */
export function isVisible(v: Viewport, size: Size, p: Point, margin = 60): boolean {
  const s = toScreen(v, size, p);
  return s.x >= margin && s.y >= margin && s.x <= size.w - margin && s.y <= size.h - margin;
}

export const worldTransform = (v: Viewport, size: Size) =>
  `translate(${size.w / 2 - v.x * v.zoom}px, ${size.h / 2 - v.y * v.zoom}px) scale(${v.zoom})`;

const clampZoom = (z: number) => Math.min(ZOOM.max, Math.max(ZOOM.min, z));

/** Zoom keeping the world point under `screen` (default: centre) still. */
export function zoomAround(v: Viewport, size: Size, zoom: number, screen: Point = { x: size.w / 2, y: size.h / 2 }): Viewport {
  const z = clampZoom(zoom);
  const w = toWorld(v, size, screen.x, screen.y);
  return { zoom: z, x: w.x - (screen.x - size.w / 2) / z, y: w.y - (screen.y - size.h / 2) / z };
}

type Scroll = Pick<WheelEvent, "deltaX" | "deltaY" | "deltaMode" | "ctrlKey" | "metaKey" | "shiftKey">;

/** Scrolling moves the view. Pinching (browsers send it as Ctrl + scroll) or Ctrl/⌘ + scrolling zooms around `screen`. */
export function scrollViewport(v: Viewport, size: Size, e: Scroll, screen: Point): Viewport {
  const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? size.h : 1;
  let dx = e.deltaX * unit;
  let dy = e.deltaY * unit;
  if (e.ctrlKey || e.metaKey) {
    // A pinch sends a few px at a time but one mouse notch sends 100 or more, so cap the step.
    return zoomAround(v, size, v.zoom * Math.exp(-0.01 * Math.min(25, Math.max(-25, dy))), screen);
  }
  // Shift + mouse wheel scrolls sideways; some browsers have already swapped the axes.
  if (e.shiftKey && !dx) [dx, dy] = [dy, 0];
  return { ...v, x: v.x + dx / v.zoom, y: v.y + dy / v.zoom };
}

/** Two fingers moved from `from` to `to` since the view was `v`: it follows the point between them and zooms with their distance. */
export function pinchViewport(v: Viewport, size: Size, from: [Point, Point], to: [Point, Point]): Viewport {
  const mid = ([a, b]: [Point, Point]) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const gap = ([a, b]: [Point, Point]) => Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
  const start = mid(from), end = mid(to);
  const z = zoomAround(v, size, (v.zoom * gap(to)) / gap(from), start);
  return { ...z, x: z.x - (end.x - start.x) / z.zoom, y: z.y - (end.y - start.y) / z.zoom };
}

/** Next preset zoom in the given direction (35% → 120%), beyond them in 20% steps. */
export function stepZoom(z: number, dir: 1 | -1): number {
  const presets = ZOOM.presets;
  if (dir > 0) return presets.find((p) => p > z + 0.001) ?? z * 1.2;
  return [...presets].reverse().find((p) => p < z - 0.001) ?? z / 1.2;
}

export function fitViewport(graph: Graph, size: Size): Viewport {
  const box = boundsOf(Object.values(graph.nodes).map((n) => ({ x: n.x, y: n.y, r: n.size + 40 })));
  if (!box) return { x: 0, y: 0, zoom: 1 };
  // Room for the controls, but not a third of a phone's screen.
  const zoom = clampZoom(Math.min(1.2, (size.w - Math.min(120, size.w * 0.12)) / box.w, (size.h - Math.min(160, size.h * 0.3)) / box.h));
  return { x: box.x + box.w / 2, y: box.y + box.h / 2 + 15 / zoom, zoom };
}
