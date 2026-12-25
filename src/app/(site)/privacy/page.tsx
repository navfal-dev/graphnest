import type { Metadata } from "next";
import Link from "next/link";
import { GITHUB } from "@/components/site/links";
import { SiteHeader } from "@/components/site/SiteHeader";
import s from "@/components/site/site.module.css";

export const metadata: Metadata = { title: "Privacy", description: "What Graphnest stores about you, who can see it and how to delete it." };

export default function Page() {
  return (
    <>
      <SiteHeader />
      <main className={`${s.main} ${s.legal}`}>
        <h1>Privacy</h1>
        <p>Last updated 25 December 2026</p>
        <p>
          Graphnest is made and run by me, Navfal. This page covers the website and app at this address. Anyone can also run their own copy of
          Graphnest; for those copies, ask the person who runs them.
        </p>

        <h2>If you try it without an account</h2>
        <p>
          Your map stays in your browser and isn&apos;t sent to the server. Clearing your browser data erases it. It only reaches the server if you
          choose to save it to an account.
        </p>

        <h2>If you have an account</h2>
        <p>The server stores:</p>
        <ul>
          <li><b>Your sign-in details:</b> your name, email address and a scrambled form of your password that can&apos;t be turned back into it.</li>
          <li><b>If you use Google:</b> the name, email address, picture link and account ID Google sends, and the sign-in tokens that come with them.</li>
          <li><b>Your maps:</b> projects, pages, nodes, links, groups, notes and the images you upload.</li>
          <li><b>Your sign-ins:</b> when you signed in, your IP address and your browser type, to keep accounts safe. Tries to sign in are also
            counted by IP address for a short while, to stop password guessing.</li>
          <li><b>Your settings,</b> such as saved colours.</li>
        </ul>

        <h2>If you ask for Pro</h2>
        <p>
          When you press “I want Pro” on the <Link href="/pricing">pricing page</Link>, the server stores your email address and the date, so I can write
          to you about Pro. It is used for nothing else. It is erased when you delete your account, or when you ask me to.
        </p>

        <h2>Who can see your maps</h2>
        <p>
          In the app, only you. But maps are not end-to-end encrypted, so as the person who runs the server I could technically read them in the
          database. I won&apos;t, unless you ask me to help with a problem or the law requires it. If that isn&apos;t private enough for what you&apos;re
          mapping, <a href={GITHUB}>run your own copy</a>.
        </p>

        <p>
          To run the service, I can see a list of accounts: name, email address, when you joined and were last active, and how many projects and items
          and how much image space you use. It doesn&apos;t show what&apos;s in your maps.
        </p>

        <h2>Other companies involved</h2>
        <ul>
          <li><b>The hosting companies</b> that run the server and the database and store the images.</li>
          <li><b>Resend,</b> which delivers any email Graphnest sends.</li>
          <li><b>Google,</b> only if you choose to sign in with it.</li>
        </ul>
        <p>There are no ads and no outside analytics or tracking, and your data is never sold.</p>

        <h2>Cookies and browser storage</h2>
        <p>
          Graphnest uses one cookie to keep you signed in, one that tells this website you are, and a short-lived one while you sign in with Google. Your browser also keeps your light or
          dark choice, edits that haven&apos;t been saved yet, your trial map if you made one, and a count of the minutes you&apos;ve used the app, so it can
          ask for a GitHub star once.
        </p>

        <h2>Deleting your data</h2>
        <ul>
          <li><b>A page or project:</b> it is erased from the server right away, with the images only it used.</li>
          <li><b>An image you take off a node:</b> the file is erased the next time you delete a page or project, if you uploaded it more than an hour before. Deleting your account always erases it.</li>
          <li><b>Your account:</b> open <Link href="/app/account" prefetch={false}>your account page</Link> and choose “Delete my account”. Your maps, images and sign-in details are erased right away.</li>
        </ul>
        <p>Copies in server backups last until those backups are replaced.</p>

        <h2>Questions</h2>
        <p>
          To ask about your data, message me through the links on the <Link href="/about">about page</Link>. You can also{" "}
          <a href={`${GITHUB}/issues`}>open an issue on GitHub</a>, but issues are public, so leave private details out. If this page changes, the date at
          the top changes too.
        </p>
      </main>
    </>
  );
}
