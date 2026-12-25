// No "server-only" here: scripts/seed.ts loads this through data.ts, outside Next.js.
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { AwsClient } from "aws4fetch";

// Images go to a bucket (Cloudflare R2, Amazon S3 or anything that speaks S3) when these are set, and to a folder on this machine
// otherwise. More than one server needs the bucket, so each can show what another one saved.
const S3 = ["S3_ENDPOINT", "S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"] as const;

function openBucket() {
  const missing = S3.filter((k) => !process.env[k]);
  if (missing.length === S3.length) return null;
  // Falling back to the folder here would lose images on hosts that wipe their disk.
  if (missing.length) throw new Error(`Image storage is half set up: ${missing.join(", ")} missing.`);
  const client = new AwsClient({
    accessKeyId: process.env.S3_ACCESS_KEY_ID!, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
    service: "s3", region: process.env.S3_REGION || "auto", retries: 2,
  });
  const base = `${process.env.S3_ENDPOINT!.replace(/\/+$/, "")}/${process.env.S3_BUCKET}`;
  return (method: string, id: string, body?: Uint8Array<ArrayBuffer>) =>
    client.fetch(`${base}/${id}.webp`, {
      method, body, signal: AbortSignal.timeout(15_000),
      // Next.js's fetch streams the body. Without its size it goes out in chunks, which Neon's storage refuses for all but tiny files.
      headers: body && { "content-type": "image/webp", "content-length": String(body.byteLength) },
    });
}
const bucket = openBucket();

const failed = async (what: string, res: Response) => new Error(`${what} failed: ${res.status} ${(await res.text()).slice(0, 300)}`);

const uploadDir = () => path.resolve(/* turbopackIgnore: true */ process.env.UPLOAD_DIR ?? "./uploads");
const uploadPath = (id: string) => path.join(uploadDir(), `${id}.webp`);

export async function saveUpload(id: string, data: Uint8Array<ArrayBuffer>): Promise<void> {
  if (!bucket) {
    await mkdir(uploadDir(), { recursive: true });
    return writeFile(uploadPath(id), data);
  }
  const res = await bucket("PUT", id, data);
  if (!res.ok) throw await failed("Saving an image", res);
}

/** The image's bytes, or null when the file is gone. */
export async function readUpload(id: string): Promise<BodyInit | null> {
  if (!bucket) return readFile(uploadPath(id)).then((b) => new Uint8Array(b), () => null);
  const res = await bucket("GET", id);
  if (res.status === 404) return null;
  if (!res.ok) throw await failed("Reading an image", res);
  return res.body;
}

/** Deletes image files whose rows are already gone. A failure is logged, not thrown: the person's delete has happened. */
export async function removeUploads(ids: string[]): Promise<void> {
  await Promise.all(ids.map(async (id) => {
    try {
      if (!bucket) return await rm(uploadPath(id), { force: true });
      const res = await bucket("DELETE", id);
      if (!res.ok && res.status !== 404) throw await failed("Deleting", res);
    } catch (e) {
      console.error(`Couldn't delete image ${id}`, e);
    }
  }));
}
