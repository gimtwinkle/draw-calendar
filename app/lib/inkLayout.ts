import type { Stroke } from "./types";

interface Box {
  s: Stroke;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface PackedInk {
  items: { s: Stroke; dx: number; dy: number }[];
  width: number;
  height: number;
  /** typical height of one handwritten line, in page units */
  letter: number;
}

function boxOf(s: Stroke): Box {
  const r = s.size / 2;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of s.points) {
    if (x < x0) x0 = x;
    if (y < y0) y0 = y;
    if (x > x1) x1 = x;
    if (y > y1) y1 = y;
  }
  return { s, x0: x0 - r, y0: y0 - r, x1: x1 + r, y1: y1 + r };
}

/**
 * Squeeze a page of handwriting for the month grid: the blank page around it goes,
 * each written line is moved flush left, the lines are stacked tightly, and wide
 * gaps inside a line shrink. Stroke shapes themselves are untouched.
 */
export function packInk(strokes: Stroke[]): PackedInk | null {
  const boxes = strokes.filter((s) => s.points.length > 0).map(boxOf);
  if (boxes.length === 0) return null;

  // Lines of writing: strokes whose heights overlap belong to the same line.
  boxes.sort((a, b) => a.y0 - b.y0);
  const rows: { y0: number; y1: number; boxes: Box[] }[] = [];
  for (const b of boxes) {
    const row = rows[rows.length - 1];
    if (row && b.y0 < row.y1) {
      row.y1 = Math.max(row.y1, b.y1);
      row.boxes.push(b);
    } else rows.push({ y0: b.y0, y1: b.y1, boxes: [b] });
  }

  const heights = rows.map((r) => r.y1 - r.y0).sort((a, b) => a - b);
  const letter = Math.max(12, heights[Math.floor(heights.length / 2)]);
  const lineGap = letter * 0.25;
  const wordGap = letter * 0.5;

  const items: PackedInk["items"] = [];
  let y = 0;
  let width = 0;
  for (const row of rows) {
    row.boxes.sort((a, b) => a.x0 - b.x0);
    let x = 0;
    let segEnd = -Infinity;
    let shift = 0;
    for (const b of row.boxes) {
      if (b.x0 > segEnd + letter) {
        // a wide gap: start a new group right after the previous one
        shift = (segEnd === -Infinity ? 0 : x + wordGap) - b.x0;
        segEnd = b.x1;
      } else segEnd = Math.max(segEnd, b.x1);
      x = Math.max(x, segEnd + shift);
      items.push({ s: b.s, dx: shift, dy: y - row.y0 });
    }
    width = Math.max(width, x);
    y += row.y1 - row.y0 + lineGap;
  }
  return { items, width, height: y - lineGap, letter };
}
