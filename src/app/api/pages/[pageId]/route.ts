import { deletePage, updatePage } from "@/server/data";
import { authed, notFound, pagePatch, parse } from "@/server/http";

type Ctx = RouteContext<"/api/pages/[pageId]">;

export const PATCH = authed(async (userId, req, ctx: Ctx) =>
  (await updatePage(userId, (await ctx.params).pageId, await parse(req, pagePatch))) ? new Response(null, { status: 204 }) : notFound(),
);

export const DELETE = authed(async (userId, _req, ctx: Ctx) => {
  const r = await deletePage(userId, (await ctx.params).pageId);
  if (r === "last") return Response.json({ error: "A project needs at least one page." }, { status: 409 });
  return r === "ok" ? new Response(null, { status: 204 }) : notFound();
});
