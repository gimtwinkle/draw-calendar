import { getStroke } from "perfect-freehand";
import type { InkPoint, Stroke } from "./types";

const avg = (a: number, b: number) => (a + b) / 2;

const at = (x: number, y: number) => `${x.toFixed(2)},${y.toFixed(2)}`;

/**
 * A smooth closed line around the outline: curves from midpoint to midpoint, bent by the points between.
 * Every curve names its own control point. (The shorter `T` takes it from the curve before, so rounding
 * adds up along the line: its edges come out rough, and tremble while the stroke is still growing.)
 */
function toPath(pts: number[][]): string {
  const len = pts.length;
  if (len === 0) return "";
  if (len < 4) return `M${pts.map((p) => at(p[0], p[1])).join("L")}Z`;
  let d = `M${at(pts[0][0], pts[0][1])}`;
  for (let i = 1; i < len - 1; i++) {
    const [x, y] = pts[i];
    const n = pts[i + 1];
    d += `Q${at(x, y)} ${at(avg(x, n[0]), avg(y, n[1]))}`;
  }
  return d + "Z";
}

export function strokePath(
  points: InkPoint[],
  o: { size: number; pen?: boolean; highlighter?: boolean },
  last = true,
): string {
  return toPath(
    getStroke(points, {
      size: o.size,
      thinning: o.highlighter ? 0 : o.pen ? 0.6 : 0.45,
      smoothing: 0.5,
      streamline: o.highlighter ? 0.6 : 0.45,
      simulatePressure: !o.pen,
      last,
    }),
  );
}

/** Does a circle at (x, y) touch this stroke? */
export function hitsStroke(s: Stroke, x: number, y: number, r: number): boolean {
  const rr = r + s.size / 2;
  const pts = s.points;
  for (let i = 0; i < pts.length; i++) {
    const [px, py] = pts[i];
    if (Math.hypot(px - x, py - y) <= rr) return true;
    if (i > 0) {
      const [qx, qy] = pts[i - 1];
      if (Math.hypot(avg(px, qx) - x, avg(py, qy) - y) <= rr) return true;
    }
  }
  return false;
}
