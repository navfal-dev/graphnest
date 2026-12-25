import Link from "next/link";
import { Logo } from "@/editor/Logo";
import s from "./AuthForm.module.css";

/** The panel sign-in and account pages sit in. `inApp`: keeps the app's colours, and the logo goes to the projects. */
export function AuthCard({ title, inApp = false, children }: { title: string; inApp?: boolean; children: React.ReactNode }) {
  return (
    <main className={s.page} data-site={inApp ? undefined : ""}>
      <div className={s.card}>
        <Link href={inApp ? "/app" : "/"} className={s.home}><Logo /></Link>
        <h1 className={s.title}>{title}</h1>
        {children}
      </div>
    </main>
  );
}
