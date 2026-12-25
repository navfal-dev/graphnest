import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { after } from "next/server";
import { isOwner } from "./admin";
import { deleteUserImages } from "./data";
import { db } from "./db";
import { emailEnabled, sendLink } from "./email";
import { account, rateLimit, session, user, verification } from "./schema";

export const googleEnabled = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg", schema: { user, session, account, verification, rateLimit } }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    // Sent after the response, so its timing doesn't show whether the address has an account.
    sendResetPassword: async ({ user, url }) =>
      after(() => sendLink(user.email, "Reset your Graphnest password",
        "Open this link to choose a new password. It works for one hour. If you didn't ask for it, you can ignore this email.", url)),
    revokeSessionsOnPasswordReset: true,
    // Opening the emailed link proves the address is theirs, which also lets Google sign-in join this account.
    onPasswordReset: async ({ user: u }) => {
      await db.update(user).set({ emailVerified: true }).where(eq(user.id, u.id));
    },
  },
  // Confirming is optional: people can start at once. A confirmed address can also be used with Google (Better Auth refuses to join
  // an unconfirmed one, so nobody can claim an address in advance).
  emailVerification: {
    sendOnSignUp: emailEnabled,
    expiresIn: 60 * 60 * 24,
    sendVerificationEmail: async ({ user, url }) =>
      after(() => sendLink(user.email, "Confirm your email for Graphnest",
        "Open this link to confirm your email address. It works for one day. If you didn't sign up for Graphnest, ignore this email.", url)),
  },
  user: {
    // Deleting the user row removes their projects and settings with it (foreign keys cascade); image files are ours to remove.
    deleteUser: { enabled: true, beforeDelete: (u) => deleteUserImages(u.id) },
  },
  socialProviders: googleEnabled
    ? { google: { clientId: process.env.GOOGLE_CLIENT_ID!, clientSecret: process.env.GOOGLE_CLIENT_SECRET!, prompt: "select_account" } }
    : {},
  // Attempts are counted in the database, so guessing doesn't get easier with every server added. Only in production, like the default.
  rateLimit: { storage: "database" },
  advanced: {
    database: { generateId: "uuid" },
    // Attempts count per visitor's address. Behind a proxy that keeps a longer list in x-forwarded-for, name the header that holds only
    // the visitor's address: otherwise everyone shares one count.
    ipAddress: process.env.CLIENT_IP_HEADER ? { ipAddressHeaders: [process.env.CLIENT_IP_HEADER] } : undefined,
  },
  plugins: [nextCookies()], // must stay last
});

/** The signed-in user's id, or null. Every route handler checks this itself; the proxy only checks the cookie exists. */
export async function currentUserId(): Promise<string | null> {
  const s = await auth.api.getSession({ headers: await headers() });
  return s?.user.id ?? null;
}

/** Whether the signed-in person may see the admin page. */
export async function isAdmin(): Promise<boolean> {
  const s = await auth.api.getSession({ headers: await headers() });
  return isOwner(s?.user);
}
