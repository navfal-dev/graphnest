import { deleteProject, getProject, updateProject } from "@/server/data";
import { authed, notFound, parse, projectPatch } from "@/server/http";

type Ctx = RouteContext<"/api/projects/[projectId]">;

export const GET = authed(async (userId, _req, ctx: Ctx) => {
  const project = await getProject(userId, (await ctx.params).projectId);
  return project ? Response.json(project) : notFound();
});

export const PATCH = authed(async (userId, req, ctx: Ctx) =>
  (await updateProject(userId, (await ctx.params).projectId, await parse(req, projectPatch))) ? new Response(null, { status: 204 }) : notFound(),
);

export const DELETE = authed(async (userId, _req, ctx: Ctx) =>
  (await deleteProject(userId, (await ctx.params).projectId)) ? new Response(null, { status: 204 }) : notFound(),
);
