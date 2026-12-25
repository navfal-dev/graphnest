/** Seconds each example stays up. */
const STAY = 6.5;

interface MapNode { el: HTMLElement; x: number; y: number; w: number; h: number }
interface MapLayer {
  nodes: Record<string, MapNode>;
  links: { a: string; b: string; bend: number; lines: Element[]; tip: Element | null }[];
  groups: { el: HTMLElement; ids: string[] }[];
}

/** Draws the example window: lays links and group boxes out from the nodes' real positions, and moves on to the next map after a while. */
export class ExampleMotion {
  private maps: MapLayer[];
  private map = 0;
  private left = STAY;
  private auto = true;
  private held = false;
  private raf = 0;
  private last = 0;
  private seen = false;
  private narrow = false;
  private still = window.matchMedia("(prefers-reduced-motion: reduce)");
  private ro = new ResizeObserver(() => this.layout());
  private io = new IntersectionObserver((entries) => {
    this.seen = entries[entries.length - 1].isIntersecting;
    this.wake();
  });

  constructor(private root: HTMLElement, private win: HTMLElement, private next: () => void) {
    this.maps = [...win.querySelectorAll("[data-map]")].map((map) => ({
      nodes: Object.fromEntries([...map.querySelectorAll<HTMLElement>("[data-node]")].map((el) => [el.dataset.node!, { el, x: 0, y: 0, w: 0, h: 0 }])),
      links: [...map.querySelectorAll<SVGGElement>("[data-link]")].map((el) => {
        const [a, b, bend] = el.dataset.link!.split(">");
        return { a, b, bend: Number(bend), lines: [...el.querySelectorAll("[data-line]")], tip: el.querySelector("[data-tip]") };
      }),
      groups: [...map.querySelectorAll<HTMLElement>("[data-group]")].map((el) => ({ el, ids: el.dataset.group!.split(",") })),
    }));
    this.ro.observe(win);
    this.io.observe(win);
    this.still.addEventListener("change", this.wake);
    this.layout();
  }

  show(i: number) {
    this.map = i;
    this.left = STAY;
    this.layout();
    this.wake();
  }

  play(on: boolean) {
    this.auto = on;
    if (on) this.left = STAY;
    this.wake();
  }

  pause(held: boolean) {
    this.held = held;
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.io.disconnect();
    this.still.removeEventListener("change", this.wake);
  }

  private wake = () => {
    this.last = 0;
    if (this.still.matches) this.progress(1);
    else if (!this.raf && this.seen) this.raf = requestAnimationFrame(this.tick);
  };

  /** The line under the open tab fills up as its turn runs out. */
  private progress(done: number) {
    this.root.style.setProperty("--done", done.toFixed(3));
  }

  private tick = (now: number) => {
    this.raf = 0;
    if (this.still.matches || !this.seen) return;
    const dt = Math.min(0.05, this.last ? (now - this.last) / 1000 : 0);
    this.last = now;
    if (this.auto && !this.held) this.left -= dt;
    this.progress(this.auto ? 1 - Math.max(0, this.left) / STAY : 1);
    this.raf = requestAnimationFrame(this.tick);
    if (this.left <= 0) {
      this.left = STAY;
      this.next();
    }
  };

  private layout() {
    const { nodes, groups } = this.maps[this.map];
    const width = this.win.clientWidth;
    this.narrow = width < 700;
    this.win.style.setProperty("--k", this.narrow ? "0.76" : Math.max(0.7, Math.min(1, width / 1198)).toFixed(3));
    for (const n of Object.values(nodes)) Object.assign(n, { x: n.el.offsetLeft, y: n.el.offsetTop, w: n.el.offsetWidth, h: n.el.offsetHeight });
    const pad = this.narrow ? 15 : 22;
    for (const { el, ids } of groups) {
      const box = ids.map((id) => nodes[id]);
      const top = Math.min(...box.map((n) => n.y - n.h / 2)) - pad;
      let left = Math.min(...box.map((n) => n.x - n.w / 2)) - pad;
      let w = Math.max(...box.map((n) => n.x + n.w / 2)) + pad - left;
      const tab = (el.firstElementChild as HTMLElement).offsetWidth + (this.narrow ? 13 : 22);
      if (w < tab) {
        left -= (tab - w) / 2; // wide enough for its own tab
        w = tab;
      }
      left = Math.max(6, Math.min(left, width - 6 - w));
      const height = Math.max(...box.map((n) => n.y + n.h / 2)) + pad + 16 - top;
      Object.assign(el.style, { left: `${left}px`, top: `${top}px`, width: `${w}px`, height: `${height}px` });
    }
    this.draw();
  }

  private draw() {
    const { nodes, links } = this.maps[this.map];
    const f = (v: number) => v.toFixed(1);
    for (const l of links) {
      const a = nodes[l.a], b = nodes[l.b], bend = this.narrow ? -l.bend : l.bend;
      const cx = (a.x + b.x) / 2 - (b.y - a.y) * bend, cy = (a.y + b.y) / 2 + (b.x - a.x) * bend;
      // Unit vector along the link's end, then the point where it meets the node's edge.
      const len = Math.hypot(b.x - cx, b.y - cy) || 1, ex = (b.x - cx) / len, ey = (b.y - cy) / len;
      const r = b.w / 2 + (l.tip && ey < -0.8 ? 26 : 3); // an arrow from below stops under the name, not behind it
      const tx = b.x - ex * r, ty = b.y - ey * r, cut = l.tip ? 8 : -6;
      const d = `M${f(a.x)} ${f(a.y)} Q${f(cx)} ${f(cy)} ${f(tx - ex * cut)} ${f(ty - ey * cut)}`;
      for (const line of l.lines) line.setAttribute("d", d);
      l.tip?.setAttribute("d", `M${f(tx)} ${f(ty)}L${f(tx - ex * 11 - ey * 5)} ${f(ty - ey * 11 + ex * 5)}L${f(tx - ex * 11 + ey * 5)} ${f(ty - ey * 11 - ex * 5)}Z`);
    }
  }
}
