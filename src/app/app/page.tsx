import type { Metadata } from "next";
import { ProjectsRoute } from "@/components/routes";

export const metadata: Metadata = { title: "Projects" };

export default function Page() {
  return <ProjectsRoute />;
}
