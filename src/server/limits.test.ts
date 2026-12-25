import { expect, test } from "vitest";
import { allowWrite, LIMITS } from "./limits";

test("one person's flood of changes is stopped for a minute, and nobody else's", () => {
  for (let i = 0; i < LIMITS.writesPerMinute; i++) expect(allowWrite("a", 1000)).toBe(true);
  expect(allowWrite("a", 1000)).toBe(false);
  expect(allowWrite("b", 1000)).toBe(true);
  expect(allowWrite("a", 60_999)).toBe(false);
  expect(allowWrite("a", 61_000)).toBe(true);
});
