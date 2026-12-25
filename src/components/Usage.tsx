import Link from "next/link";
import { currentUserId, isAdmin } from "@/server/auth";
import { getUsage } from "@/server/data";
import { FREE, LIMITS } from "@/server/limits";
import s from "./AuthForm.module.css";

const number = (value: number) => value.toLocaleString("en");
// Rounded up, so one small image isn't "0 MB". Counts images taken off a map too, until the room is needed (createAsset).
const mb = (bytes: number) => number(Math.ceil((bytes / 1024 / 1024) * 10) / 10);

/** What the account holds and what it may hold. */
export async function Usage() {
  const userId = await currentUserId();
  if (!userId) return null; // Account sends them to the login page
  const used = await getUsage(userId);
  const row = (label: string, key: keyof typeof FREE, show = number, unit = "") => (
    <div>
      <dt>{label}</dt>
      <dd><b>{show(used[key])}</b>{LIMITS[key] < Infinity && ` of ${show(LIMITS[key])}`}{unit}</dd>
    </div>
  );
  return (
    <section className={`${s.form} ${s.part}`} aria-labelledby="usage">
      <h2 id="usage" className={s.subtitle}>Usage</h2>
      <dl className={s.usage}>
        {row("Projects", "projects")}
        {row("Pages", "pages")}
        {row("Nodes, links, groups and notes", "items")}
        {row("Images", "imageBytes", mb, " MB")}
      </dl>
      {LIMITS === FREE && <p className={s.switch}>You&apos;re on the Free plan. <Link href="/pricing">See pricing</Link></p>}
      {(await isAdmin()) && <p className={s.switch}><Link href="/app/admin">Open the admin page</Link></p>}
    </section>
  );
}
