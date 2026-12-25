"use client";

import { useEffect, useRef, useState } from "react";
import { ExampleMotion } from "./example-motion";
import { MAPS, type ExampleMap } from "./maps";
import s from "./site.module.css";

const PIC = { circle: s.circle, hex: s.hex, diamond: s.diamond, round: s.round };
const vars = (v: Record<string, string | number>) => v as React.CSSProperties;

/** The example window: one map per use case, moving on every few seconds until someone picks one or presses pause. */
export function Examples() {
  const root = useRef<HTMLDivElement>(null);
  const win = useRef<HTMLDivElement>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const motion = useRef<ExampleMotion>(null);
  const [map, setMap] = useState(0);
  const [auto, setAuto] = useState(true);

  useEffect(() => {
    const m = new ExampleMotion(root.current!, win.current!, () => setMap((i) => (i + 1) % MAPS.length));
    motion.current = m;
    return () => m.stop();
  }, []);

  useEffect(() => {
    motion.current?.show(map);
    // Keep the open tab in view where the tabs scroll sideways (phones).
    const bar = tabs.current!, tab = bar.children[map] as HTMLElement;
    bar.scrollLeft = tab.offsetLeft - (bar.clientWidth - tab.offsetWidth) / 2;
  }, [map]);

  const play = (on: boolean) => {
    motion.current?.play(on);
    setAuto(on);
  };

  return (
    <div ref={root} className={s.examples}>
      <div ref={tabs} className={s.tabs} role="group" aria-label="Example maps">
        {MAPS.map((m, i) => (
          <button key={m.tab} type="button" className={s.tab} aria-pressed={i === map} onClick={() => {
            play(false);
            setMap(i);
          }}>
            {m.tab}
          </button>
        ))}
      </div>
      <div className={s.frame}>
        <div className={s.frameBar}>
          <span>{MAPS[map].title} <span aria-hidden="true">/</span> <b>{MAPS[map].page}</b></span>
          <button type="button" className={s.play} onClick={() => play(!auto)} aria-label={auto ? "Stop moving through examples" : "Move through examples"}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              {auto ? (
                <>
                  <rect x="4" y="3" width="5.5" height="18" rx="1.5" />
                  <rect x="14.5" y="3" width="5.5" height="18" rx="1.5" />
                </>
              ) : (
                <path d="M6 4v16a1 1 0 0 0 1.5.9l13-8a1 1 0 0 0 0-1.8l-13-8A1 1 0 0 0 6 4z" />
              )}
            </svg>
          </button>
        </div>
        <div ref={win} className={`${s.window} ${s.dots}`}
          onPointerEnter={() => motion.current?.pause(true)} onPointerLeave={() => motion.current?.pause(false)}>
          {MAPS.map((m, i) => <MapLayer key={m.tab} map={m} open={i === map} first={i === 0} />)}
        </div>
      </div>
    </div>
  );
}

function MapLayer({ map, open, first }: { map: ExampleMap; open: boolean; first: boolean }) {
  const groupColour = Object.fromEntries(map.groups.flatMap(([, c, ids]) => ids.split(",").map((id) => [id, c])));
  const colour = (id: string) => `var(--c${map.nodes[id][6] ?? groupColour[id]})`;
  return (
    <div className={`${s.map} ${open ? s.open : ""}`} data-map role="img" aria-label={map.alt}>
      {map.groups.map(([name, c, ids]) => (
        <div key={name} className={s.group} data-group={ids} style={vars({ "--c": `var(--c${c})` })}><span>{name}</span></div>
      ))}
      <svg className={s.wires} aria-hidden="true">
        {map.links.map(([a, b, style, bend = 0]) => (
          <g key={`${a}-${b}`} data-link={`${a}>${b}>${bend}`} style={vars({ "--c": colour(a) })}>
            <path data-line className={style === "dash" ? `${s.wire} ${s.dashed}` : s.wire} />
            {style === "flow" && <path data-line className={`${s.wire} ${s.flowing}`} />}
            {style === "arrow" && <path data-tip className={s.tip} />}
          </g>
        ))}
        {map.notes.map(([on], i) => (
          <g key={on} data-link={`note${i}>${on}>0`} style={vars({ "--c": "var(--note-border)" })}>
            <path data-line className={`${s.wire} ${s.noteWire}`} />
          </g>
        ))}
      </svg>
      {Object.entries(map.nodes).map(([id, [name, picture, x, y, shape, size = 66]], i) => (
        <div key={id} className={`${s.node} ${s.pictured}`} data-node={id} style={vars({ "--x": `${x}%`, "--y": `${y}%`, "--s": size, "--i": i, "--c": colour(id) })}>
          <div className={s.pop}>
            {/* eslint-disable-next-line @next/next/no-img-element -- a small SVG, nothing to optimise */}
            <div className={`${s.pic} ${PIC[shape]}`}><img src={`/nodes/${picture}.svg`} alt="" loading={first ? "eager" : "lazy"} /></div>
            <span>{name}</span>
          </div>
        </div>
      ))}
      {map.notes.map(([on, text, x, y], i) => (
        <div key={on} className={`${s.node} ${s.note}`} data-node={`note${i}`} style={vars({ "--x": `${x}%`, "--y": `${y}%`, "--i": 9 + i })}>
          <div className={s.pop}>{text}</div>
        </div>
      ))}
    </div>
  );
}
