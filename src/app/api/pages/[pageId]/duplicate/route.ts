import { duplicatePage } from "@/server/data";
import { authed, notFound } from "@/server/http";

export const POST = authed(async (userId, _req, ctx: RouteContext<"/api/pages/[pageId]/duplicate">) => {
  const page = await duplicatePage(userId, (await ctx.params).pageId);
  return page ? Response.json(page, { status: 201 }) : notFound();
});
