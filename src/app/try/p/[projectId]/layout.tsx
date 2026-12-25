import { Suspense } from "react";
import { TrialWorkspace } from "@/components/trial";

// As in the app: the editor lives in the layout, so switching pages within a project keeps it mounted.
export default function Layout({ children }: LayoutProps<"/try/p/[projectId]">) {
  return (
    <>
      <Suspense>
        <TrialWorkspace />
      </Suspense>
      {children}
    </>
  );
}
