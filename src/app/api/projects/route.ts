import { createProject, listProjects } from "@/server/data";
import { authed, parse, projectInput } from "@/server/http";

export const GET = authed(async (userId) => Response.json(await listProjects(userId)));

export const POST = authed(async (userId, req) =>
  Response.json(await createProject(userId, await parse(req, projectInput)), { status: 201 }),
);
