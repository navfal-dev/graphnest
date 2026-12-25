import { expect, it } from "vitest";
import { pinchViewport, scrollViewport, toScreen, toWorld } from "./viewport";

const size = { w: 800, h: 600 };
const at = { x: 200, y: 100 };
const view = { x: 10, y: 20, zoom: 0.5 };
const scroll = (e: Partial<WheelEvent>) => scrollViewport(view, size, { deltaX: 0, deltaY: 0, deltaMode: 0, ctrlKey: false, metaKey: false, shiftKey: false, ...e }, at);

it("two fingers move the view, and a pinch zooms around the cursor", () => {
  expect(scroll({ deltaX: 30, deltaY: -10 })).toEqual({ x: 70, y: 0, zoom: 0.5 });
  expect(scroll({ deltaY: 30, shiftKey: true })).toEqual({ x: 70, y: 20, zoom: 0.5 });

  const pinched = scroll({ deltaY: -10, ctrlKey: true });
  expect(pinched.zoom).toBeGreaterThan(0.5);
  expect(toWorld(pinched, size, at.x, at.y).x).toBeCloseTo(toWorld(view, size, at.x, at.y).x);
  // One mouse notch is a small step, not a jump.
  expect(scroll({ deltaY: -120, ctrlKey: true }).zoom).toBeLessThan(0.7);
});

it("two fingers on a touch screen carry what's between them, and spreading them zooms in", () => {
  const between = toWorld(view, size, 200, 100);
  const v = pinchViewport(view, size, [{ x: 150, y: 100 }, { x: 250, y: 100 }], [{ x: 200, y: 300 }, { x: 400, y: 300 }]);
  expect(v.zoom).toBe(1);
  expect(toScreen(v, size, between)).toEqual({ x: 300, y: 300 });
});
