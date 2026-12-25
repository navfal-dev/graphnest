import { afterEach, expect, test, vi } from "vitest";
import { alertOwner } from "./alert";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

test("tells the owner once per kind of error, without what people typed", async () => {
  const send = vi.fn<typeof fetch>(async () => new Response("{}"));
  vi.stubGlobal("fetch", send);
  const broken = (id: string) => new Error(`Failed query: insert into notes\nparams: my private note ${id}`, { cause: new Error(`value "${id}" is out of range`) });

  await alertOwner("POST /api", broken("1"));
  expect(send).not.toHaveBeenCalled(); // not set up

  vi.stubEnv("RESEND_API_KEY", "test");
  vi.stubEnv("ADMIN_EMAIL", "owner@example.com");
  await alertOwner("POST /api", broken("1"));
  await alertOwner("POST /api", broken("2"));
  expect(send).toHaveBeenCalledTimes(1);
  const mail = String(send.mock.calls[0][1]?.body);
  expect(mail).toContain("out of range");
  expect(mail).toContain("owner@example.com");
  expect(mail).not.toContain("private note");

  send.mockRejectedValueOnce(new Error("offline"));
  vi.spyOn(console, "error").mockImplementation(() => {});
  await expect(alertOwner("GET /", new Error("another kind"))).resolves.toBeUndefined();
});
