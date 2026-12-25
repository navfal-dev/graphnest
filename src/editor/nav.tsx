// Navigation is passed in, so the editor runs under Next.js now and under Tauri later (HANDOFF §4).
export interface Nav {
  projectsHref: string;
  projectHref(projectId: string): string;
  pageHref(projectId: string, pageId: string): string;
  go(href: string, opts?: { replace?: boolean }): void;
  /** The code on GitHub, for the star button. */
  starHref?: string;
  /** Both are missing when nobody is signed in (the trial). `signOut` rejects when it didn't work. */
  accountHref?: string;
  signOut?(): Promise<void>;
}

/** A real link (middle-click and "open in new tab" work) that navigates through `nav` on a plain click. */
export function NavLink({ nav, href, onClick, ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { nav: Nav; href: string }) {
  return (
    <a
      href={href}
      {...rest}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        nav.go(href);
      }}
    />
  );
}
