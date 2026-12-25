import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { ForgotForm } from "@/components/ForgotForm";
import { emailEnabled } from "@/server/email";

export const metadata: Metadata = { title: "Reset your password" };

async function Form() {
  await connection();
  return <ForgotForm emailEnabled={emailEnabled} />;
}

export default function Page() {
  return (
    <Suspense>
      <Form />
    </Suspense>
  );
}
