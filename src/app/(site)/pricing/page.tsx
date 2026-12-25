import type { Metadata } from "next";
import Link from "next/link";
import { Arrow } from "@/components/site/Arrow";
import { Net } from "@/components/site/Net";
import { SiteHeader } from "@/components/site/SiteHeader";
import s from "@/components/site/site.module.css";
import { WantPro } from "@/components/site/WantPro";
import { FREE } from "@/server/limits";

export const metadata: Metadata = { title: "Pricing", description: "Use Graphnest free on this site, or run your own copy without limits." };

const n = (value: number) => value.toLocaleString("en");

export default function Page() {
  return (
    <>
      <SiteHeader current="pricing" />
      <main className={s.main}>
        <section className={`${s.section} ${s.dots}`}>
          <div className={s.wrap}>
            <h1>Free to use. Free to run yourself.</h1>
            <p className={s.lead}>Use Graphnest here with a free account, or run your own copy without limits.</p>

            <div className={s.plans}>
              <section className={s.plan} aria-labelledby="free">
                <h2 id="free">Free</h2>
                <p className={s.price}>$0</p>
                <p className={s.about}>On this site, with nothing to set up.</p>
                <ul>
                  <li>{n(FREE.projects)} projects, {n(FREE.pages)} pages</li>
                  <li>{n(FREE.items)} nodes, links, groups and notes</li>
                  <li>{FREE.imageBytes / 1024 / 1024} MB of images, resized to fit nodes</li>
                </ul>
                <div>
                  <Link href="/signup" prefetch={false} data-when="signed-out" className={`${s.cta} ${s.big}`}>Create a free account</Link>
                  <Link href="/app" prefetch={false} data-when="signed-in" className={`${s.cta} ${s.big}`}>Open your projects <Arrow /></Link>
                </div>
              </section>

              <section className={s.plan} aria-labelledby="pro">
                <h2 id="pro">Pro</h2>
                <p className={s.price}>$5 <small>a month, planned</small></p>
                <p className={s.about}>More room on this site, once it&apos;s ready. The price and limits may still change.</p>
                <ul>
                  <li>Unlimited projects and pages</li>
                  <li>50,000 nodes, links, groups and notes</li>
                  <li>1 GB of images</li>
                </ul>
                <WantPro />
              </section>

              <section className={s.plan} aria-labelledby="own">
                <h2 id="own">Run it yourself</h2>
                <p className={s.price}>$0</p>
                <p className={s.about}>The same app on your own computer or server. You&apos;ll need to be comfortable with a terminal.</p>
                <ul>
                  <li>Unlimited projects and pages</li>
                  <li>Unlimited nodes, links, groups and notes</li>
                  <li>As many images as your disk holds</li>
                </ul>
                <div>
                  <Link href="/#open-source" className={`${s.cta} ${s.secondary} ${s.big}`}>See how to set it up</Link>
                </div>
              </section>
            </div>
          </div>
        </section>

        <section className={`${s.section} ${s.tinted}`} aria-labelledby="full">
          <Net walk={0} links={[[0, 1], [1, 2]]} dots={[[3, 24, 4, 2], [4.6, 82, 5, 1], [28, 92, 4, 4]]} />
          <div className={`${s.wrap} ${s.split}`}>
            <h2 id="full">When you reach a limit</h2>
            <div>
              <p className={s.lead}>Nothing you made is deleted, and you can keep editing it. To add more, delete something you no longer need.</p>
              <p className={s.lead}>There&apos;s no export yet, so maps can&apos;t move between this site and your own copy.</p>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
