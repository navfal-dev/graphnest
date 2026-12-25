import Link from "next/link";
import { Arrow } from "@/components/site/Arrow";
import { Examples } from "@/components/site/Examples";
import { GITHUB } from "@/components/site/links";
import { Net } from "@/components/site/Net";
import { SiteHeader } from "@/components/site/SiteHeader";
import { AddArt, ConnectArt, GroupArt } from "@/components/site/StepArt";
import s from "@/components/site/site.module.css";
import { Icon } from "@/editor/Icon";

const STEPS = [
  { Art: AddArt, title: "Add anything", body: "People, companies, ideas. Pick a shape and a colour, or drop in a picture." },
  { Art: ConnectArt, title: "Connect with meaning", body: "Give each link a direction, a style and an optional weight, so the lines say something." },
  { Art: GroupArt, title: "Group without the mess", body: "Group a selection and add a note. Groups make room for each other, so nothing overlaps." },
];

export default function Page() {
  return (
    <>
      <SiteHeader />
      <main className={s.main}>
        <section className={`${s.hero} ${s.dots}`}>
          <Net walk={0} links={[[0, 1], [1, 2], [0, 2], [3, 4], [4, 5], [3, 5]]}
            dots={[[5, 11, 4, 2], [11.5, 25, 5, 3], [3.4, 39, 4, 4], [95.5, 10, 5, 1], [88.5, 26, 4, 2], [96.8, 40, 4, 3]]} />
          <div className={s.heroInner}>
            <h1>Map things and how they connect.</h1>
            <p className={s.sub}>An infinite canvas for anything made of connections: your work, your notes, your family, a game’s lore.</p>
            <div className={s.actions}>
              <Link href="/try" data-when="signed-out" className={`${s.cta} ${s.big}`}>Try it now <Arrow /></Link>
              <Link href="/signup" prefetch={false} data-when="signed-out" className={`${s.cta} ${s.secondary} ${s.big}`}>Create a free account</Link>
              <Link href="/app" prefetch={false} data-when="signed-in" className={`${s.cta} ${s.big}`}>Open your projects <Arrow /></Link>
            </div>
            <p className={s.small}><span data-when="signed-out">No account needed to try it. </span>Free and open source. <a href="#open-source">Self-host it</a></p>
            <Examples />
          </div>
        </section>

        <section className={s.section} aria-labelledby="steps">
          <Net walk={1} links={[[0, 1], [1, 2], [0, 2], [2, 3]]} dots={[[70, 13, 4, 4], [83, 24, 5, 1], [95.5, 12, 4, 2], [97, 60, 4, 3]]} />
          <div className={s.wrap}>
            <h2 id="steps">Three steps to a first map.</h2>
            <div className={s.columns}>
              {STEPS.map(({ Art, title, body }) => (
                <div key={title}>
                  <Art />
                  <h3>{title}</h3>
                  <p>{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="open-source" className={`${s.section} ${s.tinted}`} aria-labelledby="oss">
          <Net walk={0} links={[[0, 1], [1, 2]]} dots={[[3, 24, 4, 2], [4.6, 82, 5, 1], [28, 92, 4, 4]]} />
          <div className={`${s.wrap} ${s.split}`}>
            <div>
              <h2 id="oss">Yours to read, run and change.</h2>
              <p className={s.lead}>The whole app is on GitHub. Run it on your own server with Node and Postgres.</p>
              <p className={s.starRow}><a href={GITHUB} className={`${s.cta} ${s.secondary} ${s.big}`}><Icon name="star" /> Star on GitHub</a></p>
            </div>
            <pre className={s.code} aria-label="Setup commands">
              <i>$</i> git clone {GITHUB}{"\n"}
              <i>$</i> cd graphnest && pnpm install{"\n"}
              <i>$</i> docker compose up -d <i># starts the Postgres database</i>{"\n"}
              <i>$</i> cp .env.example .env.local{"\n"}
              <i>$</i> pnpm db:migrate && pnpm dev
            </pre>
          </div>
        </section>
      </main>
    </>
  );
}
