import "server-only";
import { z } from "zod";
import { backgroundSchema, graphSettingsSchema, hex, viewportSchema } from "@/core/schema";
import { currentUserId } from "./auth";

export const notFound = () => Response.json({ error: "Not found" }, { status: 404 });

/** Wraps a route handler: 401 unless signed in, 400 on bad input, 500 logged. */
export function authed<C>(handler: (userId: string, req: Request, ctx: C) => Promise<Response>) {
  return async (req: Request, ctx: C): Promise<Response> => {
    const userId = await currentUserId();
    if (!userId) return Response.json({ error: "Not signed in" }, { status: 401 });
    try {
      return await handler(userId, req, ctx);
    } catch (e) {
      if (e instanceof BadInput) return Response.json({ error: e.message, issues: e.issues }, { status: 400 });
      console.error(e);
      return Response.json({ error: "Something went wrong" }, { status: 500 });
    }
  };
}

class BadInput extends Error {
  constructor(public issues: unknown) {
    super("Invalid request");
  }
}

export async function parse<T>(req: Request, schema: z.ZodType<T>): Promise<T> {
  const r = schema.safeParse(await req.json().catch(() => undefined));
  if (!r.success) throw new BadInput(z.treeifyError(r.error));
  return r.data;
}

const name = z.string().trim().min(1).max(120);
export const projectInput = z.object({ name, colour: hex.optional() });
export const projectPatch = projectInput.partial();
export const pageInput = z.object({ name });
export const pagePatch = z.object({
  name: name.optional(),
  position: z.number().int().min(0).optional(),
  background: backgroundSchema.optional(),
  viewport: viewportSchema.optional(),
  graphSettings: graphSettingsSchema.optional(),
});
export const preferencesPatch = z.object({
  customColours: z.array(hex).max(12).optional(),
  ui: z.object({ sidebarOpen: z.boolean().optional() }).optional(),
});
