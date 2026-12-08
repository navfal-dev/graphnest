import { getPageGraph } from "@/server/data";
import { authed, notFound } from "@/server/http";

export const GET = authed(async (userId, _req, ctx: RouteContext<"/api/pages/[pageId]/graph">) => {
  const graph = await getPageGraph(userId, (await ctx.params).pageId);
  return graph ? Response.json(graph) : notFound();
});
