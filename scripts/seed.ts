// Seeds the fictional "Startup ecosystem" demo project (4 pages) for a user.
// Usage: pnpm db:seed [email]   (default demo@graphnest.test, password demo-pass-123 if it has to create the user)
import { eq } from "drizzle-orm";
import type { GraphOp } from "../src/core/ops";
import type { GraphNode, Shape } from "../src/core/types";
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

const G = {
  founders: { name: "Founders", colour: "#A78BFA" },
  companies: { name: "Companies", colour: "#2DD4BF" },
  investors: { name: "Investors", colour: "#FBBF24" },
  media: { name: "Media & Events", colour: "#F472B6" },
};
type GroupKey = keyof typeof G;

const N: [key: string, label: string, sub: string, g: GroupKey, x: number, y: number, shape: Shape, size: number][] = [
  ["mc", "Maya Chen", "Co-founder · CEO", "founders", -600, -160, "circle", 30],
  ["lp", "Leo Park", "Co-founder · CTO", "founders", -690, -10, "circle", 28],
  ["ar", "Ana Ruiz", "Co-founder · Design", "founders", -520, -10, "circle", 28],
  ["ol", "Orbit Labs", "Robotics startup", "companies", 0, -120, "hexagon", 42],
  ["ks", "Kite Systems", "Former employer", "companies", -80, 40, "hexagon", 30],
  ["nb", "Nimbus AI", "Partner", "companies", 100, 30, "hexagon", 32],
  ["nc", "Northwind Capital", "Lead investor", "investors", 510, -130, "diamond", 36],
  ["sf", "Seedling Fund", "Angel fund", "investors", 600, 20, "diamond", 30],
  ["tw", "TechWeek '26", "Conference", "media", -360, 460, "rounded", 28],
  ["tl", "The Ledger", "Feature story", "media", 0, 500, "rounded", 26],
  ["sp", "Signal Podcast", "Episode 112", "media", 340, 470, "rounded", 26],
];

const L: [a: string, b: string, label: string, style: "solid" | "dashed" | "flowing", directed?: boolean, weight?: number][] = [
  ["mc", "ol", "founded", "solid", true], ["lp", "ol", "founded", "solid", true], ["ar", "ol", "founded", "solid", true],
  ["mc", "lp", "co-founders", "solid"], ["lp", "ar", "co-founders", "solid"], ["mc", "ar", "co-founders", "solid"],
  ["ar", "ks", "ex-employee", "dashed"], ["lp", "ks", "ex-employee", "dashed"],
  ["nc", "ol", "led Series A", "flowing", true, 12], ["sf", "ol", "seed round", "flowing", true, 2],
  ["sf", "nb", "invested", "solid", true, 3], ["nc", "sf", "co-invest", "solid"],
  ["ol", "nb", "partnership", "flowing"], ["ks", "ol", "spun out", "solid", true],
  ["tw", "mc", "speaker", "solid"], ["tw", "ar", "panel", "solid"],
  ["sp", "ol", "featured", "solid"], ["tl", "nb", "covered", "solid"], ["tl", "ol", "covered", "solid"],
];

function pageOps(onlyGroups: GroupKey[] | null): GraphOp[] {
  const keep = (g: GroupKey) => !onlyGroups || onlyGroups.includes(g);
  const gid = new Map<GroupKey, string>(), nid = new Map<string, string>();
  const ops: GraphOp[] = [];
  (Object.keys(G) as GroupKey[]).filter(keep).forEach((k, position) => {
    gid.set(k, crypto.randomUUID());
    ops.push({ type: "addGroup", group: { id: gid.get(k)!, ...G[k], position, collapsed: false, hidden: false } });
  });
  for (const [key, label, sublabel, g, x, y, shape, size] of N) {
    if (!keep(g)) continue;
    nid.set(key, crypto.randomUUID());
    const node: GraphNode = { id: nid.get(key)!, groupId: gid.get(g)!, label, sublabel, shape, colour: null, size, imageUrl: null, initials: null, x, y, data: {} };
    ops.push({ type: "addNode", node });
  }
  L.forEach(([a, b, label, style, directed = false, weight = null], i) => {
    if (!nid.has(a) || !nid.has(b)) return;
    ops.push({ type: "addLink", link: { id: crypto.randomUUID(), sourceId: nid.get(a)!, targetId: nid.get(b)!, label, directed, weight, style, curve: i % 2 ? 0.12 : -0.12 } });
  });
  if (gid.has("founders")) ops.push({ type: "addNote", note: { id: crypto.randomUUID(), targetType: "group", targetId: gid.get("founders")!, text: "All three left Kite Systems together to start Orbit.", x: 10, y: -190, colour: null } });
  if (nid.has("nc")) ops.push({ type: "addNote", note: { id: crypto.randomUUID(), targetType: "node", targetId: nid.get("nc")!, text: "Board seat confirmed? Check the term sheet before Thursday.", x: -140, y: -250, colour: null } });
  return ops;
}

async function main() {
  const userId = await ensureUser();
  const project = await createProject(userId, { name: "Startup ecosystem", colour: "#2DD4BF" });
  const first = project.pages[0];
  await updatePage(userId, first.id, { name: "Overview", graphSettings: { directedByDefault: false, showWeights: true, drift: true } });
  await applyPageOps(userId, first.id, 0, pageOps(null));
  for (const [name, groups] of [["Money trail", ["companies", "investors"]], ["Founders", ["founders", "companies"]], ["Press & events", ["media", "companies"]]] as const) {
    const p = (await createPage(userId, project.id, name))!;
    await applyPageOps(userId, p.id, 0, pageOps([...groups]));
  }
  console.log(`Seeded "Startup ecosystem" for ${email}.`);
}

main().finally(() => pool.end());
