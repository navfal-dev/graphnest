import Link from "next/link";
import { GITHUB } from "@/components/site/links";
import s from "@/components/site/site.module.css";

export default function Layout({ children }: LayoutProps<"/">) {
  return (
    // `data-site` opts these pages into light mode; the app keeps its own colours (tokens.css).
    <div className={s.site} data-site>
      {children}
      <footer className={s.footer}>
        <div>
          <span>© 2026 Graphnest contributors</span>
          <Link href="/about">About</Link>
          <Link href="/pricing">Pricing</Link>
          <a href={GITHUB}>GitHub</a>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
        </div>
      </footer>
    </div>
  );
}
