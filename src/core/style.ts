import type { Background, Graph, GraphNode } from "./types";
import { DEFAULT_NODE_COLOUR } from "./types";

export type ZoomLevel = "detail" | "compact" | "overview";

export const ZOOM = { min: 0.2, max: 2.5, presets: [0.35, 0.5, 0.7, 0.85, 1, 1.2] };

/** Semantic zoom: detail ≥ 70%, compact 40–70%, overview < 40%. */
export function zoomLevel(zoom: number): ZoomLevel {
  return zoom >= 0.7 ? "detail" : zoom >= 0.4 ? "compact" : "overview";
}

export function nodeColour(g: Graph, n: GraphNode): string {
  return n.colour ?? (n.groupId ? g.groups[n.groupId]?.colour : undefined) ?? DEFAULT_NODE_COLOUR;
}

export function initialsOf(label: string): string {
  const words = label.split(/\s+/).filter((w) => /^[\p{L}\p{N}]/u.test(w));
  if (!words.length) return "?";
  return (words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2)).toUpperCase();
}

/** Perceived brightness 0–1 of a #RRGGBB colour. */
export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

/** Black or white, whichever reads better on a #RRGGBB fill (always at least 4.5:1). */
export function inkOn(hex: string): "#000000" | "#FFFFFF" {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => (v <= 10 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? "#000000" : "#FFFFFF"; // 0.179: both contrast equally
}

export function rgba(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${alpha})`;
}

const BASE: Record<Background["kind"], string> = {
  dots: "#0A0C11",
  grid: "#0B0E14",
  light: "#F3F2EC",
  dark: "#06070A",
  custom: "#1B2340",
};

export function backgroundColour(bg: Background): string {
  return bg.kind === "custom" && bg.colour ? bg.colour : BASE[bg.kind];
}

/** UI chrome follows the canvas: bright backgrounds get the light theme. */
export function themeFor(bg: Background): "light" | "dark" {
  return luminance(backgroundColour(bg)) > 0.55 ? "light" : "dark";
}
