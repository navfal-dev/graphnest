import type { Metadata } from "next";
import { Suspense } from "react";
import { ResetForm } from "@/components/ResetForm";

// The address holds a one-time token, so it isn't passed on to other sites.
export const metadata: Metadata = { title: "Choose a new password", referrer: "no-referrer" };

export default function Page() {
  return (
    <Suspense>
      <ResetForm />
    </Suspense>
  );
}
