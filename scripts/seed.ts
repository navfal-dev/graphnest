// Seeds the fictional "Startup ecosystem" demo project (4 pages) for a user.
// Usage: pnpm db:seed [email]   (default demo@graphnest.test, password demo-pass-123 if it has to create the user)
import { eq } from "drizzle-orm";
import { SAMPLE_PROJECT, sampleOps } from "../src/core/sample";
import { db, pool } from "../src/server/db";
import { applyPageOps, createPage, createProject, updatePage } from "../src/server/data";
import { user } from "../src/server/schema";

const email = process.argv[2] ?? "demo@graphnest.test";

async function ensureUser(): Promise<string> {
  const [u] = await db.select({ id: user.id }).from(user).where(eq(user.email, email));
  if (u) return u.id;
  const res = await fetch(`${process.env.BETTER_AUTH_URL}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: process.env.BETTER_AUTH_URL! },
    body: JSON.stringify({ email, password: "demo-pass-123", name: "Demo User" }),
  });
  if (!res.ok) throw new Error(`Couldn't create ${email} (is the dev server running?): ${await res.text()}`);
  return (await res.json()).user.id;
}

async function main() {
  const userId = await ensureUser();
  const project = await createProject(userId, SAMPLE_PROJECT);
  const first = project.pages[0];
  await updatePage(userId, first.id, { name: "Overview", graphSettings: { directedByDefault: false, showWeights: true, drift: false } });
  await applyPageOps(userId, first.id, 0, sampleOps());
  for (const [name, groups] of [["Money trail", ["companies", "investors"]], ["Founders", ["founders", "companies"]], ["Press & events", ["media", "companies"]]] as const) {
    const p = (await createPage(userId, project.id, name))!;
    await applyPageOps(userId, p.id, 0, sampleOps([...groups]));
  }
  console.log(`Seeded "Startup ecosystem" for ${email}.`);
}

main().finally(() => pool.end());
