import { expect, test } from "vitest";
import { byWeek, isOwner, monthsLeft } from "./admin";

test("only the owner's confirmed address opens the admin page", () => {
  const me = "Owner@Example.com";
  expect(isOwner({ email: "owner@example.com", emailVerified: true }, me)).toBe(true);
  expect(isOwner({ email: "owner@example.com", emailVerified: false }, me)).toBe(false);
  expect(isOwner({ email: "someone@example.com", emailVerified: true }, me)).toBe(false);
  expect(isOwner(undefined, me)).toBe(false);
  // Without the setting nobody gets in, not even an account without an address.
  expect(isOwner({ email: "", emailVerified: true }, "")).toBe(false);
  expect(isOwner({ email: "owner@example.com", emailVerified: true }, undefined)).toBe(false);
});

test("growth: weeks count each account once, and the forecast says when storage is full", () => {
  const now = Date.UTC(2026, 11, 25), ago = (days: number) => new Date(now - days * 86_400_000);
  const weeks = byWeek([ago(0), ago(6), ago(7), ago(83), ago(200)], now);
  expect(weeks.map((w) => w.count)).toEqual([1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 2]);
  expect(monthsLeft(400, 100, 1000)).toBe(6);
  expect(monthsLeft(400, 0, 1000)).toBeNull();
  expect(monthsLeft(1200, 100, 1000)).toBe(0);
});
