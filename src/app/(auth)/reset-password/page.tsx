import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ResetForm } from "@/components/ResetForm";
import { emailEnabled } from "@/server/email";

// The address holds a one-time token, so it isn't passed on to other sites.
export const metadata: Metadata = { title: "Choose a new password", referrer: "no-referrer" };

async function Form() {
  await connection();
  if (!emailEnabled) notFound();
  return <ResetForm />;
}

export default function Page() {
  return (
    <Suspense>
      <Form />
    </Suspense>
  );
}
