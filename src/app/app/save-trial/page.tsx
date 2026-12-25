import type { Metadata } from "next";
import { SaveTrial } from "@/components/trial";

export const metadata: Metadata = { title: "Saving your map" };

export default function Page() {
  return <SaveTrial />;
}
