const LINKED = "pricing page";

/** How long a message that goes away by itself stays: longer when there's a link in it to reach. */
export const messageTime = (text: string) => (text.includes(LINKED) ? 20_000 : 6000);

/** Messages are plain text. The one a full account gets from the server names the pricing page: that part becomes a link, in a new tab so the map stays open. */
export function Message({ text }: { text: string }) {
  const at = text.indexOf(LINKED);
  if (at < 0) return text;
  return <>{text.slice(0, at)}<a href="/pricing" target="_blank">{LINKED}</a>{text.slice(at + LINKED.length)}</>;
}
