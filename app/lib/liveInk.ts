import { strokePath } from "./ink";
import type { PenStyle } from "./styles";
import type { InkPoint } from "./types";

/** The line is drawn this far ahead of the last known pencil position (about what the screen takes to show it). */
const AHEAD_MS = 12;
/** …but never further than this, in page units. */
const AHEAD_MAX = 16;

/**
 * Where the pencil will be in a moment, going by its last ~24ms: straight on, and less the more it is turning.
 * `times` are the points' times in ms. Null when it's hardly moving or there's too little to go by.
 */
export function lookAhead(pts: InkPoint[], times: number[]): InkPoint | null {
  const n = pts.length - 1;
  let k = n;
  while (k > 0 && times[n] - times[k] < 24) k--;
  const h = (k + n) >> 1;
  const dt = times[n] - times[h];
  if (h === k || h === n || dt < 3) return null;
  const a = [pts[h][0] - pts[k][0], pts[h][1] - pts[k][1]];
  const b = [pts[n][0] - pts[h][0], pts[n][1] - pts[h][1]];
  const la = Math.hypot(a[0], a[1]);
  const lb = Math.hypot(b[0], b[1]);
  if (la < 0.3 || lb < 0.3) return null;
  const straight = Math.max(0, (a[0] * b[0] + a[1] * b[1]) / (la * lb));
  const go = Math.min((lb / dt) * AHEAD_MS * straight, AHEAD_MAX) / lb;
  return [pts[n][0] + b[0] * go, pts[n][1] + b[1] * go, pts[n][2]];
}

/**
 * The stroke being drawn right now, on a canvas of its own.
 * Going through React and the big ink <svg> for every pencil move makes it stutter on an iPad;
 * the finished stroke joins the others there when the pencil lifts.
 * The canvas covers only the part of the page on screen, however tall the page is.
 */
export class LiveInk {
  private raf = 0;
  private scale = 1; // page units (the page is 1000 wide) → canvas pixels
  private top = 0; // where the canvas starts, in page units
  private stroke: { pts: InkPoint[]; times: number[]; pen: boolean; style: PenStyle } | null = null;
  private moved = false; // new points since the last paint
  private movedAt = 0;
  private early = false; // painted at once since the last frame
  private guessed = false; // the last paint ran ahead of the pencil

  constructor(
    private canvas: HTMLCanvasElement,
    private page: HTMLElement,
  ) {}

  /** Start a stroke. `pts` (and their `times`) are read again on every paint: keep adding to them, then call `draw`. */
  begin(pts: InkPoint[], times: number[], pen: boolean, style: PenStyle) {
    this.clear();
    this.fit();
    this.stroke = { pts, times, pen, style };
    // like the finished ones: see .highlighters and InkPath
    this.canvas.style.opacity = style.highlighter ? "0.55" : style.pencil ? "0.75" : "1";
    this.canvas.style.mixBlendMode = style.highlighter ? "multiply" : "normal";
    this.draw();
  }

  /** Draw what there is: at once, so the line keeps up with the pencil, then at most once more per frame. */
  draw() {
    this.moved = true;
    this.movedAt = performance.now();
    if (!this.early) this.paint(true);
    this.early = true;
    this.raf ||= requestAnimationFrame(this.frame);
  }

  private frame = () => {
    this.raf = 0;
    this.early = false;
    if (!this.stroke) return;
    if (this.moved) this.paint(true);
    // the pencil stopped: back to where it really is
    else if (this.guessed && performance.now() - this.movedAt > 24) this.paint(false);
    if (this.guessed) this.raf = requestAnimationFrame(this.frame);
  };

  clear() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.stroke = null;
    this.early = false;
    this.wipe();
  }

  /**
   * The finished stroke is in the <svg> now. The canvas may reach the screen a frame before the <svg> does,
   * and the stroke would blink, so it stays a moment longer. (Not see-through ink: twice is darker.)
   */
  settle() {
    const s = this.stroke;
    if (!s || s.style.highlighter || s.style.pencil) return this.clear();
    cancelAnimationFrame(this.raf);
    if (this.guessed) this.paint(false); // ends where the pencil did
    this.raf = requestAnimationFrame(() => {
      this.raf = requestAnimationFrame(() => this.clear());
    });
  }

  /** Lay the canvas over the visible part of the page. (Setting its size is slow, so only when it changed.) */
  fit() {
    const r = this.page.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const h = Math.min(window.innerHeight, r.height);
    const top = Math.max(0, Math.min(-r.top, r.height - h));
    const cw = Math.round(r.width * dpr);
    const ch = Math.round(h * dpr);
    if (this.canvas.width !== cw || this.canvas.height !== ch) {
      this.canvas.width = cw;
      this.canvas.height = ch;
      this.canvas.style.width = `${r.width}px`;
      this.canvas.style.height = `${h}px`;
    }
    this.canvas.style.top = `${top}px`;
    this.scale = cw / 1000;
    this.top = (top * 1000) / r.width;
  }

  private wipe() {
    const g = this.canvas.getContext("2d");
    if (!g) return;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  private paint(ahead: boolean) {
    const g = this.canvas.getContext("2d");
    const s = this.stroke;
    if (!g || !s) return;
    this.wipe();
    g.setTransform(this.scale, 0, 0, this.scale, 0, -this.top * this.scale);
    g.fillStyle = s.style.color;
    const next = ahead ? lookAhead(s.pts, s.times) : null;
    this.moved = false;
    this.guessed = !!next;
    g.fill(new Path2D(strokePath(next ? [...s.pts, next] : s.pts, { ...s.style, pen: s.pen })));
  }
}
