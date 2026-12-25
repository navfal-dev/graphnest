import type { Metadata } from "next";
import Link from "next/link";
import { GITHUB } from "@/components/site/links";
import { SiteHeader } from "@/components/site/SiteHeader";
import s from "@/components/site/site.module.css";
import { FREE } from "@/server/limits";

export const metadata: Metadata = { title: "Terms", description: "The rules for using Graphnest." };

const n = (value: number) => value.toLocaleString("en");

export default function Page() {
  return (
    <>
      <SiteHeader />
      <main className={`${s.main} ${s.legal}`}>
        <h1>Terms</h1>
        <p>Last updated 25 December 2026</p>
        <p>
          These are the rules for using the Graphnest website and app at this address, which I, Navfal, run. By using it you agree to them. The
          source code is separate: its licence is in the <a href={GITHUB}>GitHub repository</a>.
        </p>

        <h2>Your account</h2>
        <p>
          You need to be at least 13, or older where your country&apos;s law says so. Use an email address that belongs to you, and keep your password to
          yourself.
        </p>

        <h2>Your maps are yours</h2>
        <p>
          You keep every right to what you put in Graphnest. You only allow me to store it and show it back to you, which is what running the app
          takes. The <Link href="/privacy">privacy page</Link> says what is stored and who can see it.
        </p>

        <h2>What isn&apos;t allowed</h2>
        <ul>
          <li>Storing anything illegal, or anything you have no right to use.</li>
          <li>Trying to get into other people&apos;s accounts, or to break or overload the service.</li>
          <li>Creating accounts automatically, or to get around the limits below.</li>
        </ul>
        <p>I may close accounts that do these things.</p>

        <h2>Limits</h2>
        <p>
          Graphnest is free. To keep it that way, one account can hold up to {n(FREE.projects)} projects, {n(FREE.pages)} pages, {n(FREE.items)}{" "}
          nodes, links, groups and notes together, and {FREE.imageBytes / 1024 / 1024} MB of images. The <Link href="/pricing">pricing page</Link> says
          what to do if you need more.
        </p>

        <h2>No guarantees</h2>
        <p>
          Graphnest is provided as it is. I do my best to keep it running and your maps safe, but it may have bugs, be unavailable or lose data, and I
          may change it or shut it down. There is no export yet, so don&apos;t keep the only copy of something important here. As far as the law
          allows, I&apos;m not liable for losses that come from using it.
        </p>

        <h2>Leaving, and changes</h2>
        <p>
          You can delete your account whenever you like, on <Link href="/app/account" prefetch={false}>your account page</Link>. If these terms change,
          the date at the top changes too.
        </p>
      </main>
    </>
  );
}
