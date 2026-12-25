import type { Metadata } from "next";
import { TrialFrame } from "@/components/trial";

export const metadata: Metadata = { title: "Try it", description: "Try Graphnest in your browser, without an account." };

export default function Layout({ children }: LayoutProps<"/try">) {
  return <TrialFrame>{children}</TrialFrame>;
}
