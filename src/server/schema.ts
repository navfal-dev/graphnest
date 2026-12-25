import { sql } from "drizzle-orm";
import {
  bigint, boolean, check, doublePrecision, index, integer, jsonb, pgTable, real, text, timestamp, uuid,
} from "drizzle-orm/pg-core";
import type { Background, GraphSettings, Viewport } from "@/core/types";

const timestamps = {
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
};
const pk = () => uuid().primaryKey().defaultRandom();

// ── Better Auth tables (its standard shape, UUID ids) ──────────────────────
export const user = pgTable("user", {
  id: pk(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: boolean().notNull().default(false),
  image: text(),
  ...timestamps,
});

export const session = pgTable("session", {
  id: pk(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
  token: text().notNull().unique(),
  ipAddress: text(),
  userAgent: text(),
  userId: uuid().notNull().references(() => user.id, { onDelete: "cascade" }),
  ...timestamps,
}, (t) => [index().on(t.userId)]);

export const account = pgTable("account", {
  id: pk(),
  accountId: text().notNull(),
  providerId: text().notNull(),
  userId: uuid().notNull().references(() => user.id, { onDelete: "cascade" }),
  accessToken: text(),
  refreshToken: text(),
  idToken: text(),
  accessTokenExpiresAt: timestamp({ withTimezone: true }),
  refreshTokenExpiresAt: timestamp({ withTimezone: true }),
  scope: text(),
  password: text(),
  ...timestamps,
}, (t) => [index().on(t.userId)]);

export const verification = pgTable("verification", {
  id: pk(),
  identifier: text().notNull(),
  value: text().notNull(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
  ...timestamps,
}, (t) => [index().on(t.identifier)]);

/** Attempts at signing in, signing up and so on, counted here so every server sees the same number. */
export const rateLimit = pgTable("rate_limit", {
  id: pk(),
  key: text().notNull().unique(),
  count: integer().notNull(),
  lastRequest: bigint({ mode: "number" }).notNull(),
});

// ── App tables ─────────────────────────────────────────────────────────────
export const projects = pgTable("projects", {
  id: pk(),
  ownerId: uuid().notNull().references(() => user.id, { onDelete: "cascade" }),
  name: text().notNull(),
  colour: text().notNull(),
  iconText: text().notNull(),
  position: integer().notNull().default(0),
  ...timestamps,
}, (t) => [index().on(t.ownerId, t.position)]);

export const pages = pgTable("pages", {
  id: pk(),
  projectId: uuid().notNull().references(() => projects.id, { onDelete: "cascade" }),
  name: text().notNull(),
  position: integer().notNull().default(0),
  background: jsonb().$type<Background>().notNull().default({ kind: "dots" }),
  viewport: jsonb().$type<Viewport>().notNull().default({ x: 0, y: 0, zoom: 1 }),
  graphSettings: jsonb().$type<GraphSettings>().notNull().default({ directedByDefault: false, showWeights: false, drift: false }),
  version: integer().notNull().default(0),
  ...timestamps,
}, (t) => [index().on(t.projectId, t.position)]);

export const groups = pgTable("groups", {
  id: uuid().primaryKey(),
  pageId: uuid().notNull().references(() => pages.id, { onDelete: "cascade" }),
  name: text().notNull(),
  colour: text().notNull(),
  position: integer().notNull().default(0),
  collapsed: boolean().notNull().default(false),
  hidden: boolean().notNull().default(false),
  ...timestamps,
}, (t) => [index().on(t.pageId)]);

export const nodes = pgTable("nodes", {
  id: uuid().primaryKey(),
  pageId: uuid().notNull().references(() => pages.id, { onDelete: "cascade" }),
  groupId: uuid().references(() => groups.id, { onDelete: "set null" }),
  label: text().notNull(),
  sublabel: text(),
  shape: text().notNull().default("circle"),
  colour: text(),
  size: integer().notNull().default(30),
  imageUrl: text(),
  initials: text(),
  x: real().notNull(),
  y: real().notNull(),
  data: jsonb().$type<Record<string, unknown>>().notNull().default({}),
  ...timestamps,
}, (t) => [
  index().on(t.pageId),
  check("nodes_shape", sql`${t.shape} in ('circle','rounded','hexagon','diamond')`),
  check("nodes_size", sql`${t.size} between 20 and 52`),
]);

export const links = pgTable("links", {
  id: uuid().primaryKey(),
  pageId: uuid().notNull().references(() => pages.id, { onDelete: "cascade" }),
  sourceId: uuid().notNull().references(() => nodes.id, { onDelete: "cascade" }),
  targetId: uuid().notNull().references(() => nodes.id, { onDelete: "cascade" }),
  label: text(),
  directed: boolean().notNull().default(false),
  weight: doublePrecision(),
  style: text().notNull().default("solid"),
  curve: real().notNull().default(0.12),
  ...timestamps,
}, (t) => [
  index().on(t.pageId),
  index().on(t.sourceId),
  index().on(t.targetId),
  check("links_style", sql`${t.style} in ('solid','dashed','flowing')`),
]);

export const notes = pgTable("notes", {
  id: uuid().primaryKey(),
  pageId: uuid().notNull().references(() => pages.id, { onDelete: "cascade" }),
  targetType: text().notNull(),
  targetId: uuid(), // node or group id; null for canvas notes (cleanup is done by the op reducer)
  text: text().notNull().default(""),
  x: real().notNull(),
  y: real().notNull(),
  colour: text(),
  ...timestamps,
}, (t) => [index().on(t.pageId), check("notes_target", sql`${t.targetType} in ('node','group','canvas')`)]);

export const userPreferences = pgTable("user_preferences", {
  userId: uuid().primaryKey().references(() => user.id, { onDelete: "cascade" }),
  customColours: text().array().notNull().default(sql`'{}'::text[]`),
  ui: jsonb().$type<{ sidebarOpen?: boolean; starAsked?: boolean }>().notNull().default({}),
  ...timestamps,
});

export const assets = pgTable("assets", {
  id: pk(),
  ownerId: uuid().notNull().references(() => user.id, { onDelete: "cascade" }),
  url: text().notNull(),
  mime: text().notNull(),
  bytes: integer().notNull(),
  width: integer().notNull(),
  height: integer().notNull(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, (t) => [index().on(t.ownerId)]);

/** People who said they'd pay for Pro. Visitors without an account can be on it, so it isn't tied to one. */
export const proInterest = pgTable("pro_interest", {
  email: text().primaryKey(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});
