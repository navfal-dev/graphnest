import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";
import { createAsset } from "@/server/data";
import { authed } from "@/server/http";
import { uploadDir, uploadPath } from "@/server/uploads";

const MAX_BYTES = 5 * 1024 * 1024;
const FORMATS = new Set(["png", "jpeg", "webp"]);
const bad = (error: string, status = 400) => Response.json({ error }, { status });

/** Image upload: PNG, JPG or WebP up to 5 MB, re-encoded as WebP of at most 512px. */
export const POST = authed(async (userId, req) => {
  // Refuse big bodies before reading them. shortcut: a client that omits Content-Length is still read whole; cap at the reverse proxy too.
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES + 64 * 1024) return bad("Images can be up to 5 MB.", 413);
  const file = (await req.formData().catch(() => null))?.get("file");
  if (!(file instanceof File)) return bad("Attach an image as the `file` field.");
  if (file.size > MAX_BYTES) return bad("Images can be up to 5 MB.", 413);

  const input = Buffer.from(await file.arrayBuffer());
  // The real format comes from the bytes, not the file name or MIME type. The pixel cap stops decompression bombs.
  const image = sharp(input, { limitInputPixels: 40_000_000 });
  const meta = await image.metadata().catch(() => null);
  if (!meta?.format || !FORMATS.has(meta.format)) return bad("Use a PNG, JPG or WebP image.");

  const out = await image
    .rotate()
    .resize(512, 512, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 86 })
    .toBuffer({ resolveWithObject: true })
    .catch(() => null);
  if (!out) return bad("That image couldn't be read.");

  const id = randomUUID();
  await mkdir(uploadDir(), { recursive: true });
  await writeFile(uploadPath(id), out.data);
  const url = `/api/assets/${id}`;
  await createAsset(userId, { id, url, mime: "image/webp", bytes: out.data.length, width: out.info.width, height: out.info.height });
  return Response.json({ url }, { status: 201 });
});
