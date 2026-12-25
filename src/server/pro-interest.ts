import "server-only";
import type { BetterAuthPlugin } from "better-auth";
import { APIError, createAuthEndpoint, getSessionFromCtx } from "better-auth/api";
import { z } from "zod";
import { db } from "./db";
import { proInterest } from "./schema";

/**
 * POST /api/auth/pro-interest: puts someone on the list of people who would pay for Pro. Signed in, it is always the account's own
 * address; otherwise the one they typed, which nobody has confirmed. It's a Better Auth plugin because visitors can use it without an
 * account: that way it is counted per visitor in the database, like sign-in attempts.
 */
export const proInterestPlugin = {
  id: "pro-interest",
  endpoints: {
    wantPro: createAuthEndpoint("/pro-interest", { method: "POST", body: z.object({ email: z.email().max(254).optional() }) }, async (ctx) => {
      const email = ((await getSessionFromCtx(ctx))?.user.email ?? ctx.body.email)?.toLowerCase();
      if (!email) throw new APIError("BAD_REQUEST", { message: "An email address is needed" });
      await db.insert(proInterest).values({ email }).onConflictDoNothing(); // the answer doesn't say who was already on it
      return ctx.json({ email });
    }),
  },
  rateLimit: [{ pathMatcher: (path) => path === "/pro-interest", window: 3600, max: 5 }],
} satisfies BetterAuthPlugin;
