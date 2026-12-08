export interface Point {
  x: number;
  y: number;
}

export interface Curve {
  d: string;
  /** Control point of the quadratic curve. */
  c: Point;
  /** Point halfway along the curve, for labels and weight badges. */
  mid: Point;
}

/** Quadratic curve from a to b, bent sideways by `bend` × length. A→B and B→A bend to opposite sides. */
export function curveBetween(a: Point, b: Point, bend: number): Curve {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const k = len * bend;
  const c = { x: (a.x + b.x) / 2 - (dy / len) * k, y: (a.y + b.y) / 2 + (dx / len) * k };
  return { d: `M${a.x} ${a.y} Q${c.x} ${c.y} ${b.x} ${b.y}`, c, mid: quadAt(a, c, b, 0.5) };
}

export function quadAt(a: Point, c: Point, b: Point, t: number): Point {
  const u = 1 - t;
  return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y };
}

/** Curve parameter where the curve from a enters the circle of `radius` around b (binary search). */
function enterT(a: Point, c: Point, b: Point, radius: number): number {
  let lo = 0, hi = 1;
  for (let i = 0; i < 20; i++) {
    const t = (lo + hi) / 2, p = quadAt(a, c, b, t);
    if (Math.hypot(p.x - b.x, p.y - b.y) > radius) lo = t;
    else hi = t;
  }
  return lo;
}

/**
 * Arrowhead triangle whose tip touches a circle of `radius` around b, pointing along the curve, plus the curve
 * cut short at the arrow's base (`d`), so the line doesn't show through the arrow or past its tip.
 */
export function arrowHead(a: Point, c: Point, b: Point, radius: number, size = 9): { points: string; d: string } {
  const tTip = enterT(a, c, b, radius);
  const tip = quadAt(a, c, b, tTip);
  const back = quadAt(a, c, b, Math.max(0, tTip - 0.02));
  const ang = Math.atan2(tip.y - back.y, tip.x - back.x);
  const p = (da: number) => `${tip.x - size * Math.cos(ang + da)},${tip.y - size * Math.sin(ang + da)}`;
  // The curve is nearly straight over one arrow length, so its base is about `size` further out from b.
  const t = enterT(a, c, b, radius + size * Math.cos(0.45));
  const c1 = { x: a.x + (c.x - a.x) * t, y: a.y + (c.y - a.y) * t }, end = quadAt(a, c, b, t);
  return { points: `${tip.x},${tip.y} ${p(0.45)} ${p(-0.45)}`, d: `M${a.x} ${a.y} Q${c1.x} ${c1.y} ${end.x} ${end.y}` };
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * Greedy label placement, in priority order. Each label takes its first candidate spot that is clear of the
 * obstacles and of labels already placed; failing that, the first one clear of placed labels only (it may cover
 * an obstacle); failing that, null (hide it). Returns the chosen candidate index per label.
 */
export function placeLabels(labels: Box[][], obstacles: Box[]): (number | null)[] {
  const placed: Box[] = [];
  return labels.map((candidates) => {
    const free = (b: Box) => !placed.some((p) => overlaps(b, p));
    let i = candidates.findIndex((b) => free(b) && !obstacles.some((o) => overlaps(b, o)));
    if (i < 0) i = candidates.findIndex(free);
    if (i < 0) return null;
    placed.push(candidates[i]);
    return i;
  });
}

/** Rounded outline around circles (group hull). Extra bottom padding leaves room for labels. */
export function hullBox(circles: { x: number; y: number; r: number }[], pad: number, padBottom = pad): Box | null {
  if (!circles.length) return null;
  const x0 = Math.min(...circles.map((c) => c.x - c.r)) - pad;
  const y0 = Math.min(...circles.map((c) => c.y - c.r)) - pad;
  const x1 = Math.max(...circles.map((c) => c.x + c.r)) + pad;
  const y1 = Math.max(...circles.map((c) => c.y + c.r)) + padBottom;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

export function boundsOf(points: { x: number; y: number; r?: number }[]): Box | null {
  return hullBox(points.map((p) => ({ x: p.x, y: p.y, r: p.r ?? 0 })), 0);
}

/** Gentle idle float, 6–10px, 12–30s loops, own phase per node. */
export function driftOffset(seed: number, t: number, amplitude = 8): Point {
  const ph = seed * 1.93;
  const sx = 0.21 + (seed % 7) * 0.03; // ≈ 12–30 s periods
  const sy = 0.24 + (seed % 5) * 0.035;
  return {
    x: Math.sin(t * sx + ph) * amplitude * 0.7 + Math.sin(t * sx * 0.43 + ph * 2) * amplitude * 0.3,
    y: Math.cos(t * sy + ph * 1.3) * amplitude * 0.7 + Math.cos(t * sy * 0.51 + ph) * amplitude * 0.3,
  };
}

/** Stable small integer from an id, for drift phases. */
export function seedOf(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h % 1000;
}
