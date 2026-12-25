import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

// One pool per process; dev hot reload would otherwise open a new pool on every edit.
const g = globalThis as unknown as { pgPool?: Pool };
const pool = (g.pgPool ??= openPool());

function openPool() {
  // Give up on a busy or unreachable database after 10 seconds, so the request fails with a message instead of hanging.
  const p = new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 10_000 });
  // Without a listener, a database restart while a connection is idle would end the whole server.
  p.on("error", (e) => console.error("Database connection lost", e.message));
  return p;
}

export { pool };
export const db = drizzle(pool, { schema, casing: "snake_case" });
export type Db = typeof db;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
