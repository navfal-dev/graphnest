"use client";
// Bridges Next.js routing and auth into the portable editor, which only knows the `Nav` interface.
import { useParams } from "next/navigation";
import { httpDataSource } from "@/data-source/http";
import { ProjectsScreen } from "@/editor/ProjectsScreen";
import { Workspace } from "@/editor/Workspace";
import { StarPrompt } from "./StarPrompt";
import { TrialReminder } from "./trial";
import { useNav } from "./use-nav";

export function ProjectsRoute() {
  return (
    <>
      <TrialReminder />
      <ProjectsScreen ds={httpDataSource} nav={useNav("/app")} />
    </>
  );
}

export function WorkspaceRoute() {
  const { projectId, pageId } = useParams<{ projectId: string; pageId?: string }>();
  return (
    <>
      <Workspace ds={httpDataSource} projectId={projectId} pageId={pageId} nav={useNav("/app")} />
      <StarPrompt />
    </>
  );
}
