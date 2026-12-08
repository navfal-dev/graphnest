import { useState } from "react";
import { boundsOf, type Box, type Point } from "@/core/geometry";
import { nodeColour } from "@/core/style";
import { useEditor, useEditorStore } from "./store";
import s from "./canvas.module.css";

const W = 184, H = 116, PAD = 60;

/** Nodes as dots plus the visible area. Click or drag to move the view. Pointer-only: arrow keys and fit cover keyboard use. */
export function Minimap() {
  const store = useEditorStore();
  const graph = useEditor((st) => st.graph);
  const v = useEditor((st) => st.viewport);
  const size = useEditor((st) => st.canvasSize);
  // The mapping is frozen while dragging, otherwise it would shift under the pointer as the view moves.
  const [frozen, setFrozen] = useState<Mapping | null>(null);

  const nodes = Object.values(graph.nodes);
  if (!nodes.length) return null;
  const view: Box = { x: v.x - size.w / 2 / v.zoom, y: v.y - size.h / 2 / v.zoom, w: size.w / v.zoom, h: size.h / v.zoom };
  const m = frozen ?? mapping(nodes, view);

  const go = (e: React.PointerEvent<SVGSVGElement>, animate: boolean) => {
    const r = e.currentTarget.getBoundingClientRect();
    const p = m.fromMap({ x: e.clientX - r.left, y: e.clientY - r.top });
    store.getState().setViewport({ ...store.getState().viewport, ...p }, animate);
  };

  return (
    <div className={s.minimap}>
      <svg width={W} height={H} aria-hidden="true"
        onPointerDown={(e) => {
          setFrozen(m);
          e.currentTarget.setPointerCapture(e.pointerId);
          go(e, true);
        }}
        onPointerMove={(e) => frozen && go(e, false)}
        onPointerUp={() => setFrozen(null)}
        onPointerCancel={() => setFrozen(null)}>
        {nodes.map((n) => {
          const p = m.toMap(n);
          return <circle key={n.id} cx={p.x} cy={p.y} r={Math.max(1.6, n.size * m.k)} fill={nodeColour(graph, n)} />;
        })}
        <rect className={s.minimapView} {...rect(m, view)} rx="3" />
      </svg>
    </div>
  );
}

interface Mapping {
  k: number;
  toMap(p: Point): Point;
  fromMap(p: Point): Point;
}

function mapping(nodes: { x: number; y: number; size: number }[], view: Box): Mapping {
  const content = boundsOf(nodes.map((n) => ({ x: n.x, y: n.y, r: n.size + PAD })))!;
  const x0 = Math.min(content.x, view.x), y0 = Math.min(content.y, view.y);
  const x1 = Math.max(content.x + content.w, view.x + view.w), y1 = Math.max(content.y + content.h, view.y + view.h);
  const k = Math.min(W / (x1 - x0), H / (y1 - y0));
  const ox = (W - (x1 - x0) * k) / 2 - x0 * k, oy = (H - (y1 - y0) * k) / 2 - y0 * k;
  return {
    k,
    toMap: (p) => ({ x: p.x * k + ox, y: p.y * k + oy }),
    fromMap: (p) => ({ x: (p.x - ox) / k, y: (p.y - oy) / k }),
  };
}

function rect(m: Mapping, b: Box) {
  const a = m.toMap(b);
  return { x: a.x, y: a.y, width: b.w * m.k, height: b.h * m.k };
}
