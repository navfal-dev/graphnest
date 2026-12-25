import { Suspense } from "react";
import { WorkspaceRoute } from "@/components/routes";

// The editor lives in the layout, so switching pages within a project keeps it mounted.
export default function Layout({ children }: LayoutProps<"/app/p/[projectId]">) {
  return (
    <>
      <Suspense>
        <WorkspaceRoute />
      </Suspense>
      {children}
    </>
  );
}
