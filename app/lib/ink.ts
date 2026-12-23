import { getStroke } from "perfect-freehand";
import type { InkPoint, Stroke } from "./types";

const avg = (a: number, b: number) => (a + b) / 2;

function toPath(pts: number[][]): string {
  const len = pts.length;
  if (len === 0) return "";
  if (len < 4) return `M${pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join("L")}Z`;
  let a = pts[0];
  let b = pts[1];
  const c = pts[2];
  let d = `M${a[0].toFixed(1)},${a[1].toFixed(1)} Q${b[0].toFixed(1)},${b[1].toFixed(1)} ${avg(b[0], c[0]).toFixed(1)},${avg(b[1], c[1]).toFixed(1)} T`;
  for (let i = 2; i < len - 1; i++) {
    a = pts[i];
    b = pts[i + 1];
    d += `${avg(a[0], b[0]).toFixed(1)},${avg(a[1], b[1]).toFixed(1)} `;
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
