"use client";
import s from "./site.module.css";

export function ThemeToggle() {
  const toggle = () => {
    const html = document.documentElement;
    html.dataset.mode = html.dataset.mode === "light" ? "dark" : "light";
    try {
      localStorage.setItem("graphnest:theme", html.dataset.mode);
    } catch { /* storage blocked: the choice lasts until the page is reloaded */ }
  };
  return (
    <button type="button" className={s.toggle} onClick={toggle} aria-label="Switch between light and dark mode">
      <svg className={s.sun} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </svg>
      <svg className={s.moon} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
      </svg>
    </button>
  );
}
