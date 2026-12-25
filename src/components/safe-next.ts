/** Only same-site paths, so `?next=` can't send people to another site. */
export function safeNext(next: string | null): string {
  // Browsers read "/\host" like "//host", so backslashes are out too.
  return next && /^\/(?![/\\])/.test(next) && !next.includes("\\") ? next : "/app";
}
