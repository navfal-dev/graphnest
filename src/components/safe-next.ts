/** Only same-site paths, so `?next=` can't send people to another site. */
export function safeNext(next: string | null): string {
  // Read it the way a browser does: it drops tabs and line breaks, so "/<tab>/host" is "//host", which is another site.
  if (!next?.startsWith("/") || !URL.canParse(next, "http://here")) return "/app";
  const url = new URL(next, "http://here");
  return url.host === "here" && !url.pathname.startsWith("//") ? url.pathname + url.search + url.hash : "/app";
}
