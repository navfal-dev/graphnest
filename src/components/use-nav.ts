"use client";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import type { Nav } from "@/editor/nav";
import { authClient, authMessage } from "./auth-client";
import { GITHUB } from "./site/links";

/** `base` is "/app" for the signed-in app and "/try" for the trial. */
export function useNav(base: "/app" | "/try"): Nav {
  const router = useRouter();
  return useMemo(
    () => ({
      projectsHref: base,
      starHref: GITHUB,
      projectHref: (projectId) => `${base}/p/${projectId}`,
      pageHref: (projectId, pageId) => `${base}/p/${projectId}/${pageId}`,
      go: (href, opts) => (opts?.replace ? router.replace(href) : router.push(href)),
      ...(base === "/app" && {
        accountHref: "/app/account",
        signOut: async () => {
          const { error } = await authClient.signOut();
          if (error) throw new Error(authMessage(error)); // still signed in: the login page would suggest otherwise
          // A full load: Next keeps the pages you leave in memory, and the next person must not find a typed password or your maps there.
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          location.assign("/login");
        },
      }),
    }),
    [router, base],
  );
}
