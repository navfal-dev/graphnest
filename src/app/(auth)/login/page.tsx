import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";
import { googleEnabled } from "@/server/auth";
import { emailEnabled } from "@/server/email";

export const metadata: Metadata = { title: "Log in" };

// Rendered per request, so the Google button and the password link follow the running server's settings and not the build's.
async function Form() {
  await connection();
  return <AuthForm mode="login" googleEnabled={googleEnabled} resetEnabled={emailEnabled} />;
}

export default function Page() {
  return (
    <Suspense>
      <Form />
    </Suspense>
  );
}
