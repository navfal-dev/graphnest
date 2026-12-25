import { expect, test, vi } from "vitest";
import { allowWrite, FREE, IMAGE_PX, LIMITS, WRITES_PER_MINUTE } from "./limits";

test("accounts have the Free plan's limits unless the server turns them off", async () => {
  expect(LIMITS).toEqual(FREE);
  expect(IMAGE_PX).toBe(256);
  vi.stubEnv("ACCOUNT_LIMITS", "off");
  vi.resetModules();
  const own = await import("./limits");
  vi.unstubAllEnvs();
  expect(Object.values(own.LIMITS)).toEqual([Infinity, Infinity, Infinity, Infinity]);
  expect(own.IMAGE_PX).toBe(512);
});

test("one person's flood of changes is stopped for a minute, and nobody else's", () => {
  for (let i = 0; i < WRITES_PER_MINUTE; i++) expect(allowWrite("a", 1000)).toBe(true);
  expect(allowWrite("a", 1000)).toBe(false);
  expect(allowWrite("b", 1000)).toBe(true);
  expect(allowWrite("a", 60_999)).toBe(false);
  expect(allowWrite("a", 61_000)).toBe(true);
});
