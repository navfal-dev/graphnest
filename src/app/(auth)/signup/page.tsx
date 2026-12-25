import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";
import { googleEnabled } from "@/server/auth";

export const metadata: Metadata = { title: "Create an account" };

// Rendered per request, so the Google button follows the running server's settings and not the build's.
async function Form() {
  await connection();
  return <AuthForm mode="signup" googleEnabled={googleEnabled} />;
}

export default function Page() {
  return (
    <Suspense>
      <Form />
    </Suspense>
  );
}
