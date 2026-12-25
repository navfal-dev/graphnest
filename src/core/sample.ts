import type { GraphOp } from "./ops";
import type { GraphNode, Shape } from "./types";

export const SAMPLE_PROJECT = { name: "Startup ecosystem", colour: "#2DD4BF" };

const G = {
  founders: { name: "Founders", colour: "#A78BFA" },
  companies: { name: "Companies", colour: "#2DD4BF" },
  investors: { name: "Investors", colour: "#FBBF24" },
  media: { name: "Media & Events", colour: "#F472B6" },
};
type GroupKey = keyof typeof G;

const N: [key: string, picture: string, label: string, sub: string, g: GroupKey, x: number, y: number, shape: Shape, size: number][] = [
  ["mc", "maya", "Maya Chen", "Co-founder · CEO", "founders", -600, -160, "circle", 30],
  ["lp", "leo", "Leo Park", "Co-founder · CTO", "founders", -690, -10, "circle", 28],
  ["ar", "ana", "Ana Ruiz", "Co-founder · Design", "founders", -520, -10, "circle", 28],
  ["ol", "orbit", "Orbit Labs", "Robotics startup", "companies", 0, -120, "hexagon", 42],
  ["ks", "kite", "Kite Systems", "Former employer", "companies", -80, 40, "hexagon", 30],
  ["nb", "nimbus", "Nimbus AI", "Partner", "companies", 100, 30, "hexagon", 32],
  ["nc", "northwind", "Northwind Capital", "Lead investor", "investors", 510, -130, "diamond", 36],
  ["sf", "seedling", "Seedling Fund", "Angel fund", "investors", 600, 20, "diamond", 30],
  ["tw", "techweek", "TechWeek '26", "Conference", "media", -360, 460, "rounded", 28],
  ["tl", "ledger", "The Ledger", "Feature story", "media", 0, 500, "rounded", 26],
  ["sp", "signal", "Signal Podcast", "Episode 112", "media", 340, 470, "rounded", 26],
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

/** The example map, with new ids each time. `onlyGroups` leaves the other groups out. */
export function sampleOps(onlyGroups: GroupKey[] | null = null): GraphOp[] {
  const keep = (g: GroupKey) => !onlyGroups || onlyGroups.includes(g);
  const gid = new Map<GroupKey, string>(), nid = new Map<string, string>();
  const ops: GraphOp[] = [];
  (Object.keys(G) as GroupKey[]).filter(keep).forEach((k, position) => {
    gid.set(k, crypto.randomUUID());
    ops.push({ type: "addGroup", group: { id: gid.get(k)!, ...G[k], position, collapsed: false, hidden: false } });
  });
  for (const [key, picture, label, sublabel, g, x, y, shape, size] of N) {
    if (!keep(g)) continue;
    nid.set(key, crypto.randomUUID());
    const node: GraphNode = { id: nid.get(key)!, groupId: gid.get(g)!, label, sublabel, shape, colour: null, size, imageUrl: `/nodes/${picture}.svg`, initials: null, x, y, data: {} };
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
