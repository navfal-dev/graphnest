export const SHAPES = ["circle", "rounded", "hexagon", "diamond"] as const;
export type Shape = (typeof SHAPES)[number];

export const LINK_STYLES = ["solid", "dashed", "flowing"] as const;
export type LinkStyle = (typeof LINK_STYLES)[number];

export const NOTE_TARGETS = ["node", "group", "canvas"] as const;
export type NoteTarget = (typeof NOTE_TARGETS)[number];

export interface GraphNode {
  id: string;
  groupId: string | null;
  label: string;
  sublabel: string | null;
  shape: Shape;
  colour: string | null; // null = inherit from group
  size: number; // radius px, 20–52
  imageUrl: string | null;
  initials: string | null; // null = derive from label
  x: number;
  y: number;
  data: Record<string, unknown>;
}

export interface GraphLink {
  id: string;
  sourceId: string;
  targetId: string;
  label: string | null;
  directed: boolean;
  weight: number | null;
  style: LinkStyle;
  curve: number; // bend amount; sign = side
}

export interface GraphGroup {
  id: string;
  name: string;
  colour: string;
  position: number;
  collapsed: boolean;
  hidden: boolean;
}

export interface GraphNote {
  id: string;
  targetType: NoteTarget;
  targetId: string | null;
  text: string;
  x: number; // offset from target, or absolute for canvas notes
  y: number;
  colour: string | null;
}

export interface Graph {
  nodes: Record<string, GraphNode>;
  links: Record<string, GraphLink>;
  groups: Record<string, GraphGroup>;
  notes: Record<string, GraphNote>;
}

export const BACKGROUND_KINDS = ["dots", "grid", "light", "dark", "custom"] as const;
export interface Background {
  kind: (typeof BACKGROUND_KINDS)[number];
  colour?: string;
  spacing?: number;
  strength?: number;
  scalesWithZoom?: boolean;
}

export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

export interface GraphSettings {
  directedByDefault: boolean;
  showWeights: boolean;
  drift: boolean;
}

export const emptyGraph = (): Graph => ({ nodes: {}, links: {}, groups: {}, notes: {} });

export const DEFAULT_BACKGROUND: Background = { kind: "dots" };
export const DEFAULT_VIEWPORT: Viewport = { x: 0, y: 0, zoom: 1 };
export const DEFAULT_GRAPH_SETTINGS: GraphSettings = { directedByDefault: false, showWeights: false, drift: false };

export const PALETTE = ["#A78BFA", "#2DD4BF", "#FBBF24", "#F472B6", "#60A5FA", "#FB923C", "#A3E635", "#E5E7EB"];
export const DEFAULT_NODE_COLOUR = "#60A5FA";
export const NODE_SIZE = { min: 20, max: 52, default: 30 };
