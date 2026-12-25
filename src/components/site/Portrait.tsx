"use client";

import Image from "next/image";
import type { PointerEvent } from "react";
import { Net } from "./Net";
import navfal from "./navfal.webp";
import s from "./site.module.css";

const BEHIND = {
  dots: [[8, 31, 5, 1, 8, 0.9], [17, 8.5, 6, 2, 7, 1.3], [53, 5, 4, 3, 9, 0.7], [87, 13, 5, 4, 8, 1.1], [93.5, 43, 6, 1, 7, 0.8], [88, 73, 4, 2, 9, 1.4], [60, 95, 5, 3, 8, 1], [11, 80, 6, 4, 7, 1.2]],
  links: [[0, 1], [1, 2], [0, 2], [3, 4], [4, 5], [5, 6], [7, 0], [7, 3], [0, 5]],
  walk: 4,
} satisfies Pick<React.ComponentProps<typeof Net>, "dots" | "links" | "walk">;
const IN_FRONT = {
  dots: [[17, 60, 6, 2, 7, 1.1], [30, 81, 5, 3, 8, 0.8], [14.5, 92, 4, 1, 9, 1.4], [83, 25, 5, 3, 8, 0.7], [75, 11.5, 4, 2, 7, 1.3], [84, 61, 6, 1, 8, 1], [69, 88, 4.5, 4, 7, 1.5]],
  links: [[0, 1], [1, 2], [0, 2], [3, 4], [3, 5], [5, 6], [1, 6]],
  walk: 0,
} satisfies typeof BEHIND;

/** The photo tips under the mouse, a soft light follows it, and the nodes in front move more than the ones behind. */
export function Portrait() {
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") return;
    const el = e.currentTarget, r = el.getBoundingClientRect();
    el.style.setProperty("--dx", String((e.clientX - r.left) / r.width - 0.5));
    el.style.setProperty("--dy", String((e.clientY - r.top) / r.height - 0.5));
  };
  const leave = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.style.removeProperty("--dx");
    e.currentTarget.style.removeProperty("--dy");
  };
  return (
    <div className={s.face} onPointerMove={move} onPointerLeave={leave}>
      <Net {...BEHIND} opacity={0.7} className={`${s.orbit} ${s.behind}`} />
      <div className={s.card}>
        <div className={s.photo}>
          <Image src={navfal} alt="Portrait of Navfal" sizes="380px" quality={90} />
        </div>
      </div>
      <Net {...IN_FRONT} opacity={0.95} className={`${s.orbit} ${s.inFront}`} />
    </div>
  );
}
