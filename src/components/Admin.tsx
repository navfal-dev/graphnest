import Link from "next/link";
import { notFound } from "next/navigation";
import { Logo } from "@/editor/Logo";
import pr from "@/editor/projects.module.css";
import ui from "@/editor/ui.module.css";
import { getAdminStats } from "@/server/admin";
import { isAdmin } from "@/server/auth";
import s from "./Admin.module.css";

const SHOWN = 200;
const number = (value: number) => value.toLocaleString("en");
const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const size = (bytes: number) => {
  const mb = bytes / 1024 / 1024;
  return mb >= 1024 ? `${number(Math.round((mb / 1024) * 10) / 10)} GB` : `${number(Math.ceil(mb * 10) / 10)} MB`;
};
const people = (n: number) => `${number(n)} new ${n === 1 ? "account" : "accounts"}`;

/** Who uses this copy, how much they store, and how long the hosting will hold. Everyone but the owner gets "page not found". */
export async function Admin() {
  if (!(await isAdmin())) notFound();
  const a = await getAdminStats();
  const most = Math.max(1, ...a.weeks.map((w) => w.count));
  return (
    <div className={pr.page}>
      <header className={pr.header}>
        <Link href="/app" className={s.home}><Logo /></Link>
        <div className={pr.headerActions}>
          <Link href="/app" className={ui.button}>Projects</Link>
          <Link href="/app/account" className={ui.button}>Account</Link>
        </div>
      </header>
      <main className={`${pr.main} ${s.main}`}>
        <h1>Admin</h1>

        <dl className={s.totals}>
          <div><dt>Accounts</dt><dd>{number(a.accounts.length)}</dd><dd>{number(a.newThisWeek)} new this week</dd></div>
          <div><dt>Active this week</dt><dd>{number(a.activeThisWeek)}</dd><dd>{number(a.activeThisMonth)} in the last 30 days</dd></div>
          <div><dt>Near a Free limit</dt><dd>{number(a.nearLimit)}</dd><dd>at 80% or more of one</dd></div>
          <div><dt>Items stored</dt><dd>{number(a.items)}</dd><dd>nodes, links, groups and notes</dd></div>
        </dl>

        <div className={s.pair}>
          <section aria-labelledby="hosting">
            <h2 id="hosting">Room on the free hosting</h2>
            {a.storage.map((x) => {
              const share = x.used / x.max, soon = share >= 0.7 || (x.months !== null && x.months < 3);
              return (
                <div key={x.label} className={s.storage} data-soon={soon || undefined}>
                  <p><b>{x.label}</b><span>{size(x.used)} of {size(x.max)}</span></p>
                  <div className={s.track}><div style={{ width: `${Math.min(100, share * 100)}%` }} /></div>
                  <p>{soon && <strong>Plan the move to Neon&apos;s paid plan. </strong>}{lasts(x.months)}</p>
                </div>
              );
            })}
            <p className={s.hint}>
              Database running time and website traffic have limits too, which only the hosts can show:{" "}
              <a href="https://console.neon.tech/app/billing" target="_blank" rel="noreferrer">Neon usage</a>,{" "}
              <a href="https://app.netlify.com" target="_blank" rel="noreferrer">Netlify usage</a>.
            </p>
          </section>

          <section aria-labelledby="growth">
            <h2 id="growth">New accounts a week</h2>
            <ol className={s.weeks}>
              {a.weeks.map((w, i) => (
                <li key={+w.from}>
                  <span className="visually-hidden">Week from {day(w.from)}: {people(w.count)}</span>
                  <span aria-hidden="true">{w.count > 0 && number(w.count)}</span>
                  <div aria-hidden="true" style={{ height: `${(w.count / most) * 120}px` }} />
                  <small aria-hidden="true">{i % 3 === 0 && w.from.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })}</small>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <section aria-labelledby="pro">
          <h2 id="pro">Want Pro ({number(a.interested.length)})</h2>
          {a.interested.length === 0 ? <p className={s.hint}>Nobody yet. People who press “I want Pro” on the pricing page show up here.</p> : (
            <>
              <div className={s.scroll} role="region" aria-labelledby="pro" tabIndex={0}>
                <table className={s.table}>
                  <thead><tr><th scope="col">Email</th><th scope="col">Account</th><th scope="col">Asked</th></tr></thead>
                  <tbody>
                    {a.interested.slice(0, SHOWN).map((i) => (
                      <tr key={i.email}><th scope="row">{i.email}</th><td>{i.name ?? "None"}</td><td>{day(i.asked)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className={s.hint}>
                {a.interested.length > SHOWN && `The ${SHOWN} most recent. `}Without an account, the address was typed in by a visitor and may not be theirs.
              </p>
            </>
          )}
        </section>

        <section aria-labelledby="accounts">
          <h2 id="accounts">Accounts</h2>
          <div className={s.scroll} role="region" aria-labelledby="accounts" tabIndex={0}>
            <table className={s.table}>
              <thead>
                <tr><th scope="col">Account</th><th scope="col">Joined</th><th scope="col">Last active</th><th scope="col">Projects</th><th scope="col">Items</th><th scope="col">Images</th></tr>
              </thead>
              <tbody>
                {a.accounts.slice(0, SHOWN).map((u) => (
                  <tr key={u.id}>
                    <th scope="row">{u.name}{u.nearLimit && <em>Near a limit</em>}<small>{u.email}</small></th>
                    <td>{day(u.joined)}</td>
                    <td>{day(u.lastActive)}</td>
                    <td>{number(u.projects)}</td>
                    <td>{number(u.items)}</td>
                    <td>{size(u.imageBytes)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {a.accounts.length > SHOWN && <p className={s.hint}>The {SHOWN} most recently active of {number(a.accounts.length)}.</p>}
        </section>
      </main>
    </div>
  );
}

function lasts(months: number | null) {
  if (months === null) return "Nothing was added in the last 30 days.";
  if (months > 24) return "At the last 30 days' pace, it lasts more than 2 years.";
  if (months < 1) return "At the last 30 days' pace, it's full within a month.";
  return `At the last 30 days' pace, it's full in about ${Math.round(months)} ${Math.round(months) === 1 ? "month" : "months"}.`;
}
