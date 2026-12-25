import "server-only";
import { z } from "zod";
import { backgroundSchema, graphSettingsSchema, hex, viewportSchema } from "@/core/schema";
import { currentUserId } from "./auth";
import { allowWrite, LimitError } from "./limits";

export const notFound = () => Response.json({ error: "Not found" }, { status: 404 });

/** Wraps a route handler: 401 unless signed in, 429 on a flood of changes, 400 on bad input, 403 when the account is full, 500 logged. */
export function authed<C>(handler: (userId: string, req: Request, ctx: C) => Promise<Response>) {
  return async (req: Request, ctx: C): Promise<Response> => {
    const userId = await currentUserId();
    if (!userId) return Response.json({ error: "Not signed in" }, { status: 401 });
    if (req.method !== "GET" && !allowWrite(userId)) {
      return Response.json({ error: "That's a lot of changes at once. Wait a minute, then try again." }, { status: 429, headers: { "retry-after": "60" } });
    }
    try {
      return await handler(userId, req, ctx);
    } catch (e) {
      if (e instanceof BadInput) return Response.json({ error: e.message, issues: e.issues }, { status: 400 });
      if (e instanceof LimitError) return Response.json({ error: e.message }, { status: 403 });
      console.error(e);
      return Response.json({ error: "Something went wrong on our side. Please try again." }, { status: 500 });
    }
  };
}

class BadInput extends Error {
  constructor(public issues: unknown) {
    super("Invalid request");
  }
}

/** Far more than a full batch of real edits. shortcut: read whole before it's measured; cap bodies at the reverse proxy too. */
const MAX_BODY = 5 * 1024 * 1024;

export async function parse<T>(req: Request, schema: z.ZodType<T>): Promise<T> {
  const body = Number(req.headers.get("content-length") ?? 0) > MAX_BODY ? "" : await req.text();
  const r = schema.safeParse(body.length > MAX_BODY ? undefined : json(body));
  if (!r.success) throw new BadInput(z.treeifyError(r.error));
  return r.data;
}

function json(body: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    return undefined;
  }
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
