"use client";

import { useEffect, useRef } from "react";
import s from "./site.module.css";

/** x %, y %, radius, colour 1–4, then sway in px (default 4) and pace (default 1) */
type Dot = [x: number, y: number, r: number, colour: 1 | 2 | 3 | 4, sway?: number, pace?: number];

interface Props {
  dots: Dot[];
  links: [from: number, to: number][];
  /** The dot the walker starts from. */
  walk: number;
  opacity?: number;
  className?: string;
}

/** A decorative background graph: dots sway, and a small walker follows the links while the graph is on screen. */
export function Net({ dots, links, walk, opacity = 0.34, className = s.net }: Props) {
  const ref = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const svg = ref.current!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const circles = [...svg.querySelectorAll<SVGCircleElement>("[data-dot]")];
    const lines = [...svg.querySelectorAll("line")];
    const walker = svg.querySelector<SVGCircleElement>("[data-walker]")!;
    const next = dots.map((_, i) => links.flatMap(([a, b]) => (a === i ? [b] : b === i ? [a] : [])));
    const glow = dots.map(() => 0);
    let from = walk, to = next[walk][0], along = 0, t = 0, last = 0, raf = 0, seen = false;

    const tick = (now: number) => {
      raf = 0;
      if (!seen || still.matches) return;
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0);
      last = now;
      t += dt;
      const w = svg.clientWidth, h = svg.clientHeight;
      const at = dots.map(([x, y, , , sway = 4, pace = 1], i) => {
        const dx = sway * Math.sin(t * 0.28 * pace + i * 1.7), dy = sway * Math.cos(t * 0.23 * pace + i * 2.2);
        glow[i] = Math.max(0, glow[i] - dt * 0.5);
        circles[i].style.transform = `translate(${dx.toFixed(2)}px,${dy.toFixed(2)}px)`;
        circles[i].style.opacity = Math.min(1, opacity + 0.3 * glow[i]).toFixed(3);
        return [(x / 100) * w + dx, (y / 100) * h + dy];
      });
      links.forEach(([a, b], i) => {
        lines[i].setAttribute("x1", at[a][0].toFixed(1));
        lines[i].setAttribute("y1", at[a][1].toFixed(1));
        lines[i].setAttribute("x2", at[b][0].toFixed(1));
        lines[i].setAttribute("y2", at[b][1].toFixed(1));
      });
      const [ax, ay] = at[from], [bx, by] = at[to];
      along = Math.min(1, along + (dt * 30) / Math.max(60, Math.hypot(bx - ax, by - ay)));
      walker.setAttribute("cx", (ax + (bx - ax) * along).toFixed(1));
      walker.setAttribute("cy", (ay + (by - ay) * along).toFixed(1));
      if (along === 1) {
        glow[to] = 1;
        const onward = next[to].filter((i) => i !== from);
        [from, to, along] = [to, onward.length ? onward[Math.floor(Math.random() * onward.length)] : from, 0];
      }
      raf = requestAnimationFrame(tick);
    };
    const wake = () => {
      last = 0;
      if (!raf && seen && !still.matches) raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver((entries) => {
      seen = entries[entries.length - 1].isIntersecting;
      wake();
    });
    io.observe(svg);
    still.addEventListener("change", wake);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      still.removeEventListener("change", wake);
    };
  }, [dots, links, walk, opacity]);

  return (
    <svg ref={ref} className={className} aria-hidden="true">
      {links.map(([a, b]) => (
        <line key={`${a}-${b}`} x1={`${dots[a][0]}%`} y1={`${dots[a][1]}%`} x2={`${dots[b][0]}%`} y2={`${dots[b][1]}%`} />
      ))}
      {dots.map(([x, y, r, colour], i) => (
        <circle key={i} data-dot cx={`${x}%`} cy={`${y}%`} r={r} style={{ "--c": `var(--c${colour})`, opacity } as React.CSSProperties} />
      ))}
      <circle data-walker className={s.walker} cx={`${dots[walk][0]}%`} cy={`${dots[walk][1]}%`} r={2.5} />
    </svg>
  );
}
