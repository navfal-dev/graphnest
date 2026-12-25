import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { createAsset } from "@/server/data";
import { authed } from "@/server/http";
import { IMAGE_PX } from "@/server/limits";
import { removeUploads, saveUpload } from "@/server/uploads";

// Only these three readers may start, so a stranger's file never reaches the others (SVG, TIFF and so on).
sharp.block({ operation: ["VipsForeignLoad"] });
sharp.unblock({ operation: ["VipsForeignLoadPng", "VipsForeignLoadJpeg", "VipsForeignLoadWebp"] });

const MAX_BYTES = 4 * 1024 * 1024; // Netlify refuses uploads over about 4.5 MB before they reach us
const FORMATS = new Set(["png", "jpeg", "webp"]);
const bad = (error: string, status = 400) => Response.json({ error }, { status });

/** Image upload: PNG, JPG or WebP up to 4 MB, re-encoded as a small square WebP: nodes show the middle of a picture, so nothing visible is lost. */
export const POST = authed(async (userId, req) => {
  // Refuse big bodies before reading them. shortcut: a client that omits Content-Length is still read whole; cap at the reverse proxy too.
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES + 64 * 1024) return bad("Images can be up to 4 MB.", 413);
  const file = (await req.formData().catch(() => null))?.get("file");
  if (!(file instanceof File)) return bad("Attach an image as the `file` field.");
  if (file.size > MAX_BYTES) return bad("Images can be up to 4 MB.", 413);

  const input = Buffer.from(await file.arrayBuffer());
  // The real format comes from the bytes, not the file name or MIME type. The pixel cap stops decompression bombs.
  const image = sharp(input, { limitInputPixels: 40_000_000 });
  const meta = await image.metadata().catch(() => null);
  if (!meta?.format || !FORMATS.has(meta.format)) return bad("Use a PNG, JPG or WebP image.");

  const out = await image
    .rotate()
    .resize(IMAGE_PX, IMAGE_PX, { fit: "cover", withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer({ resolveWithObject: true })
    .catch(() => null);
  if (!out) return bad("That image couldn't be read.");

  const id = randomUUID();
  await saveUpload(id, new Uint8Array(out.data));
  const url = `/api/assets/${id}`;
  try {
    await createAsset(userId, { id, url, mime: "image/webp", bytes: out.data.length, width: out.info.width, height: out.info.height });
  } catch (e) {
    await removeUploads([id]); // the account is full, or the row couldn't be saved
    throw e;
  }
  return Response.json({ url }, { status: 201 });
});
