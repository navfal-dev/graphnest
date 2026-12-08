import { createPage, getProject } from "@/server/data";
import { authed, notFound, pageInput, parse } from "@/server/http";

type Ctx = RouteContext<"/api/projects/[projectId]/pages">;

export const GET = authed(async (userId, _req, ctx: Ctx) => {
  const project = await getProject(userId, (await ctx.params).projectId);
  return project ? Response.json(project.pages) : notFound();
});

export const POST = authed(async (userId, req, ctx: Ctx) => {
  const page = await createPage(userId, (await ctx.params).projectId, (await parse(req, pageInput)).name);
  return page ? Response.json(page, { status: 201 }) : notFound();
});
