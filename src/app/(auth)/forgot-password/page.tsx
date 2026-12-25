import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ForgotForm } from "@/components/ForgotForm";
import { emailEnabled } from "@/server/email";

export const metadata: Metadata = { title: "Reset your password" };

async function Form() {
  await connection();
  if (!emailEnabled) notFound(); // without email there's no way to send the link
  return <ForgotForm />;
}

export default function Page() {
  return (
    <Suspense>
      <Form />
    </Suspense>
  );
}
