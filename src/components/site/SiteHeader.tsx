import Link from "next/link";
import { Icon } from "@/editor/Icon";
import { Logo } from "@/editor/Logo";
import { GITHUB } from "./links";
import { ThemeToggle } from "./ThemeToggle";
import s from "./site.module.css";

export function SiteHeader({ current }: { current?: "about" | "pricing" }) {
  return (
    <header className={s.header}>
      <nav aria-label="Main" className={s.nav}>
        <Link href="/" className={s.logo}><Logo /></Link>
        <Link href="/about" className={s.extra} aria-current={current === "about" ? "page" : undefined}>About</Link>
        <Link href="/pricing" className={s.extra} aria-current={current === "pricing" ? "page" : undefined}>Pricing</Link>
        <a href={GITHUB} className={`${s.extra} ${s.star}`} aria-label="Star on GitHub"><Icon name="star" size={16} />Star<span>&nbsp;on GitHub</span></a>
        <ThemeToggle />
        {/* Goes to the app; the proxy sends people who aren't signed in to the login page. Not prefetched, so that redirect is never cached. */}
        <Link href="/app" prefetch={false} data-when="signed-out" className={s.login}>Log in</Link>
        <Link href="/signup" prefetch={false} data-when="signed-out" className={s.cta}>Start mapping</Link>
        <Link href="/app" prefetch={false} data-when="signed-in" className={s.cta}>Open app</Link>
      </nav>
    </header>
  );
}
