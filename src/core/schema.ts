import { z } from "zod";
import { BACKGROUND_KINDS, LINK_STYLES, NODE_SIZE, NOTE_TARGETS, SHAPES } from "./types";
import type { GraphOp } from "./ops";

export const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Expected a #RRGGBB colour");
const id = z.uuid();
const coord = z.number().finite().min(-1e6).max(1e6);
const text = (max: number) => z.string().max(max);

export const nodeSchema = z.object({
  id,
  groupId: id.nullable(),
  label: text(200),
  sublabel: text(200).nullable(),
  shape: z.enum(SHAPES),
  colour: hex.nullable(),
  size: z.number().int().min(NODE_SIZE.min).max(NODE_SIZE.max),
  imageUrl: text(500).regex(/^\/(?!\/)[\w./-]+$/, "Expected a picture on this site").nullable(),
  initials: text(3).nullable(),
  x: coord,
  y: coord,
  data: z.record(z.string(), z.unknown()).refine((d) => JSON.stringify(d).length <= 4000, "Too much extra data"),
});

export const linkSchema = z.object({
  id,
  sourceId: id,
  targetId: id,
  label: text(120).nullable(),
  directed: z.boolean(),
  weight: z.number().finite().nullable(),
  style: z.enum(LINK_STYLES),
  curve: z.number().min(-1).max(1),
});

export const groupSchema = z.object({
  id,
  name: text(120),
  colour: hex,
  position: z.int32(),
  collapsed: z.boolean(),
  hidden: z.boolean(),
});

export const noteSchema = z.object({
  id,
  targetType: z.enum(NOTE_TARGETS),
  targetId: id.nullable(),
  text: text(4000),
  x: coord,
  y: coord,
  colour: hex.nullable(),
});

export const opSchema: z.ZodType<GraphOp> = z.discriminatedUnion("type", [
  z.object({ type: z.literal("addNode"), node: nodeSchema }),
  z.object({ type: z.literal("updateNode"), id, patch: nodeSchema.omit({ id: true, groupId: true, x: true, y: true }).partial() }),
  z.object({ type: z.literal("moveNodes"), moves: z.array(z.object({ id, x: coord, y: coord })).max(5000) }),
  z.object({ type: z.literal("deleteNodes"), ids: z.array(id).max(5000) }),
  z.object({ type: z.literal("addLink"), link: linkSchema }),
  z.object({ type: z.literal("updateLink"), id, patch: linkSchema.omit({ id: true }).partial() }),
  z.object({ type: z.literal("deleteLinks"), ids: z.array(id).max(5000) }),
  z.object({ type: z.literal("addGroup"), group: groupSchema }),
  z.object({ type: z.literal("updateGroup"), id, patch: groupSchema.omit({ id: true }).partial() }),
  z.object({ type: z.literal("deleteGroup"), id }),
  z.object({ type: z.literal("setNodeGroup"), ids: z.array(id).max(5000), groupId: id.nullable() }),
  z.object({ type: z.literal("addNote"), note: noteSchema }),
  z.object({ type: z.literal("updateNote"), id, patch: noteSchema.omit({ id: true, targetType: true, targetId: true }).partial() }),
  z.object({ type: z.literal("deleteNote"), id }),
]);

export const opsBodySchema = z.object({ baseVersion: z.number().int().min(0), ops: z.array(opSchema).min(1).max(500) });

export const backgroundSchema = z.object({
  kind: z.enum(BACKGROUND_KINDS),
  colour: hex.optional(),
  spacing: z.number().min(8).max(64).optional(),
  strength: z.number().min(0).max(0.5).optional(),
  scalesWithZoom: z.boolean().optional(),
});

export const viewportSchema = z.object({ x: coord, y: coord, zoom: z.number().min(0.05).max(10) });

export const graphSettingsSchema = z.object({ directedByDefault: z.boolean(), showWeights: z.boolean(), drift: z.boolean() });
