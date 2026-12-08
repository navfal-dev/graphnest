"use client";
// Bridges Next.js routing and auth into the portable editor, which only knows the `Nav` interface.
import { useParams, useRouter } from "next/navigation";
import { useMemo } from "react";
import { httpDataSource } from "@/data-source/http";
import type { Nav } from "@/editor/nav";
import { ProjectsScreen } from "@/editor/ProjectsScreen";
import { Workspace } from "@/editor/Workspace";
import { authClient } from "./auth-client";

function useNav(): Nav {
  const router = useRouter();
  return useMemo(
    () => ({
      projectsHref: "/projects",
      projectHref: (projectId) => `/p/${projectId}`,
      pageHref: (projectId, pageId) => `/p/${projectId}/${pageId}`,
      go: (href, opts) => (opts?.replace ? router.replace(href) : router.push(href)),
      signOut: async () => {
        await authClient.signOut();
        router.replace("/login");
      },
    }),
    [router],
  );
}

export function ProjectsRoute() {
  return <ProjectsScreen ds={httpDataSource} nav={useNav()} />;
}

export function WorkspaceRoute() {
  const { projectId, pageId } = useParams<{ projectId: string; pageId?: string }>();
  return <Workspace ds={httpDataSource} projectId={projectId} pageId={pageId} nav={useNav()} />;
}
