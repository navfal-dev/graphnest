import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient();

/** Only same-site paths, so `?next=` can't send people to another site. */
export function safeNext(next: string | null): string {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/projects";
}
