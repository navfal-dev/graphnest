import { existsSync } from "node:fs";
import { defineConfig } from "drizzle-kit";

// On a host the settings are already in the environment and there is no file.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/server/schema.ts",
  out: "./drizzle",
  casing: "snake_case",
  dbCredentials: { url: process.env.DATABASE_URL! },
});
