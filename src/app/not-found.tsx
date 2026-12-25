import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/AuthCard";
import s from "@/components/AuthForm.module.css";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <AuthCard title="This page isn't here">
      <p className={s.text}>The address may be mistyped, or the page has moved.</p>
      <p className={s.switch}><Link href="/">Go to the start page</Link></p>
    </AuthCard>
  );
}
