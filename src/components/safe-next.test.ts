import { expect, test } from "vitest";
import { safeNext } from "./safe-next";

test("after signing in, only paths on this site are followed", () => {
  expect(safeNext("/app/p/1?a=b#c")).toBe("/app/p/1?a=b#c");
  for (const bad of [null, "", "app", "https://evil.example", "//evil.example", "/\\evil.example", "/\t/evil.example", "/\n/evil.example", "/.//evil.example", "/a/..//evil.example", "javascript:alert(1)"]) {
    expect(safeNext(bad), String(bad)).toBe("/app");
  }
});
