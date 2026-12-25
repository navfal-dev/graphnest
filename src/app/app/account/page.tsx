import type { Metadata } from "next";
import { Suspense } from "react";
import { Account } from "@/components/Account";
import { Usage } from "@/components/Usage";

export const metadata: Metadata = { title: "Account" };

export default function Page() {
  return <Account usage={<Suspense><Usage /></Suspense>} />;
}
