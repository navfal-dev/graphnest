import { opsBodySchema } from "@/core/schema";
import { applyPageOps } from "@/server/data";
import { authed, notFound, parse } from "@/server/http";

export const POST = authed(async (userId, req, ctx: RouteContext<"/api/pages/[pageId]/ops">) => {
  const { baseVersion, ops } = await parse(req, opsBodySchema);
  const r = await applyPageOps(userId, (await ctx.params).pageId, baseVersion, ops);
  if (!r) return notFound();
  return Response.json(r, { status: r.ok ? 200 : 409 });
});
