import { readFile } from "node:fs/promises";
import { z } from "zod";
import { getAsset } from "@/server/data";
import { authed, notFound } from "@/server/http";
import { uploadPath } from "@/server/uploads";

/** Serves an uploaded image to its owner only. */
export const GET = authed(async (userId, _req, ctx: RouteContext<"/api/assets/[assetId]">) => {
  const { assetId } = await ctx.params;
  if (!z.uuid().safeParse(assetId).success) return notFound();
  const asset = await getAsset(userId, assetId);
  const data = asset && (await readFile(uploadPath(asset.id)).catch(() => null));
  if (!asset || !data) return notFound();
  return new Response(new Uint8Array(data), {
    headers: { "content-type": asset.mime, "cache-control": "private, max-age=31536000, immutable", "x-content-type-options": "nosniff" },
  });
});
