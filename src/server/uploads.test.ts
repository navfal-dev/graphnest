import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeEach, expect, test, vi } from "vitest";

const files = new Map<string, Buffer>();
const server = createServer(async (req, res) => {
  const body = Buffer.concat(await req.toArray());
  if (!req.headers.authorization?.startsWith("AWS4-HMAC-SHA256 Credential=key/")) return res.writeHead(403).end();
  if (req.method === "PUT") files.set(req.url!, body);
  if (req.method === "DELETE") files.delete(req.url!);
  const file = files.get(req.url!);
  if (req.method === "GET" && !file) return res.writeHead(404).end();
  res.end(req.method === "GET" ? file : undefined);
}).listen(0);
afterAll(() => void server.close());

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("S3_ENDPOINT", `http://localhost:${(server.address() as AddressInfo).port}/`);
  vi.stubEnv("S3_BUCKET", "maps");
  vi.stubEnv("S3_ACCESS_KEY_ID", "key");
  vi.stubEnv("S3_SECRET_ACCESS_KEY", "secret");
});

test("images are saved in, read from and deleted from the bucket", async () => {
  const { saveUpload, readUpload, removeUploads } = await import("./uploads");
  await saveUpload("a", new Uint8Array([1, 2, 3]));
  expect([...files.keys()]).toEqual(["/maps/a.webp"]);
  expect([...new Uint8Array(await new Response(await readUpload("a")).arrayBuffer())]).toEqual([1, 2, 3]);
  await removeUploads(["a"]);
  expect(await readUpload("a")).toBeNull();
});

test("a half set up bucket stops the server instead of saving images to a disk that may be wiped", async () => {
  vi.stubEnv("S3_BUCKET", "");
  await expect(import("./uploads")).rejects.toThrow("S3_BUCKET missing");
});
