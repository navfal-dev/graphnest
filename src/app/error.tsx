"use client";

import { useEffect } from "react";
import { AuthCard } from "@/components/AuthCard";
import s from "@/components/AuthForm.module.css";

/** Shown instead of a page that crashed. Edits that weren't saved yet are still in this browser, and are sent when it opens again. */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <AuthCard title="Something went wrong">
      <p className={s.text} role="alert">This page stopped working. Your saved work is safe.</p>
      <button type="button" className={s.submit} onClick={retry}>Try again</button>
      {/* A full load, so nothing of the broken page is kept. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <p className={s.switch}><a href="/">Go to the start page</a></p>
    </AuthCard>
  );
}
