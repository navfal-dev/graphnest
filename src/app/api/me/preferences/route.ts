import { getPreferences, updatePreferences } from "@/server/data";
import { authed, parse, preferencesPatch } from "@/server/http";

export const GET = authed(async (userId) => Response.json(await getPreferences(userId)));

export const PATCH = authed(async (userId, req) => Response.json(await updatePreferences(userId, await parse(req, preferencesPatch))));
