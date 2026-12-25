import type { Metadata } from "next";
import { Arrow } from "@/components/site/Arrow";
import { GITHUB } from "@/components/site/links";
import { Net } from "@/components/site/Net";
import { Portrait } from "@/components/site/Portrait";
import { SiteHeader } from "@/components/site/SiteHeader";
import s from "@/components/site/site.module.css";

export const metadata: Metadata = {
  title: "About",
  description: "Why Graphnest exists, who makes it and what comes next.",
};

const PRINCIPLES = [
  { title: "Calm by design", body: "Nodes stay where you put them, and can drift gently if you turn that on. Nothing flashes, nothing nags." },
  { title: "Yours to run", body: "Open source. Self-host it and your maps live in your own Postgres." },
  { title: "Built to last", body: "The editor is one portable core with no server ties, so it can move to the desktop." },
];

const ROADMAP = [
  { title: "Desktop app", body: "Windows, macOS and Linux, with files you open and save." },
  { title: "Import and export", body: "CSV, JSON and pasted lists in; PNG, SVG and PDF out." },
  { title: "One node on several pages", body: "The same person or company referenced across pages." },
  { title: "Auto-layout", body: "Force, hierarchical and radial layouts on demand." },
  { title: "Templates", body: "Family tree, org chart, character web and more." },
];

export default function Page() {
  return (
    <>
      <SiteHeader current="about" />
      <main className={s.main}>
        <section className={`${s.aboutHero} ${s.dots}`}>
          <Net walk={4} links={[[0, 1], [1, 2], [0, 2], [3, 4], [4, 5], [3, 5]]}
            dots={[[6, 28, 4, 1], [13.5, 54, 5, 2], [4.5, 78, 4, 3], [85, 20, 4, 3], [95, 42, 4, 1], [87, 70, 5, 4]]} />
          <div>
            <h1>Most of what we know is a web, not a list.</h1>
            <p>
              Who backed whom, who worked where, which idea led to the next. Graphnest keeps those connections in view: every link drawn,
              weighed and annotated, and the whole shape visible when you zoom out.
            </p>
          </div>
        </section>

        <section className={s.section} aria-labelledby="principles">
          <Net walk={1} links={[[0, 1], [1, 2], [0, 2]]} dots={[[66, 16, 4, 3], [80, 27, 4, 2], [95, 14, 5, 4]]} />
          <div className={s.wrap}>
            <h2 id="principles">What we hold to</h2>
            <div className={s.columns}>
              {PRINCIPLES.map((p) => (
                <div key={p.title}>
                  <h3>{p.title}</h3>
                  <p>{p.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className={`${s.section} ${s.tinted}`} aria-labelledby="maker">
          <div className={`${s.wrap} ${s.split}`}>
            <div>
              <h2 id="maker">Hi, I’m Navfal.</h2>
              <p className={s.lead}>
                I built Graphnest because I wanted an app with a beautiful canvas to map out my ideas and the lore of video games like Phantom Blade.
              </p>
              <p className={s.lead}>I’m a software engineer. I worked at Zoho before going freelance full time.</p>
              <div className={s.moreRow}>
                <a href="https://www.linkedin.com/in/mdnavfal/" className={s.more}>Connect on LinkedIn <Arrow /></a>
                <a href="https://x.com/mdnavfal" className={s.more}>Follow me on X <Arrow /></a>
              </div>
            </div>
            <Portrait />
          </div>
        </section>

        <section className={s.section} aria-labelledby="next">
          <Net walk={1} links={[[0, 1], [1, 2], [2, 3], [0, 2]]} dots={[[5, 78, 5, 2], [17, 68, 4, 4], [29, 86, 4, 1], [42, 76, 4, 3]]} />
          <div className={`${s.wrap} ${s.split}`}>
            <div>
              <h2 id="next">Planned next</h2>
              <p className={s.lead}>The plan is public on GitHub, and so is the code. Ideas and pull requests are welcome.</p>
              <a href={GITHUB} className={s.more}>Contribute on GitHub <Arrow /></a>
            </div>
            <ul className={s.roadmap}>
              {ROADMAP.map((r) => (
                <li key={r.title}><b>{r.title}</b><span>{r.body}</span></li>
              ))}
            </ul>
          </div>
        </section>
      </main>
    </>
  );
}
