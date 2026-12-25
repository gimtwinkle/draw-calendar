import { strokePath } from "./ink";
import type { PenStyle } from "./styles";
import type { InkPoint } from "./types";

/**
 * The stroke being drawn right now, on a canvas of its own, once per screen frame.
 * Going through React and the big ink <svg> for every pencil move makes it stutter on an iPad;
 * the finished stroke joins the others there when the pencil lifts.
 * The canvas covers only the part of the page on screen, however tall the page is.
 */
export class LiveInk {
  private raf = 0;
  private scale = 1; // page units (the page is 1000 wide) → canvas pixels
  private top = 0; // where the canvas starts, in page units
  private stroke: { pts: InkPoint[]; pen: boolean; style: PenStyle } | null = null;

  constructor(
    private canvas: HTMLCanvasElement,
    private page: HTMLElement,
  ) {}

  /** Start a stroke. `pts` is read again on every frame: just keep adding to it, then call `draw`. */
  begin(pts: InkPoint[], pen: boolean, style: PenStyle) {
    this.clear();
    this.fit();
    this.stroke = { pts, pen, style };
    // like the finished ones: see .highlighters and InkPath
    this.canvas.style.opacity = style.highlighter ? "0.55" : style.pencil ? "0.75" : "1";
    this.canvas.style.mixBlendMode = style.highlighter ? "multiply" : "normal";
    this.draw();
  }

  /** Draw what there is, on the next frame. */
  draw() {
    this.raf ||= requestAnimationFrame(() => {
      this.raf = 0;
      this.paint();
    });
  }

  clear() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.stroke = null;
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

  private paint() {
    const g = this.canvas.getContext("2d");
    const s = this.stroke;
    if (!g || !s) return;
    this.wipe();
    g.setTransform(this.scale, 0, 0, this.scale, 0, -this.top * this.scale);
    g.fillStyle = s.style.color;
    g.fill(new Path2D(strokePath(s.pts, { ...s.style, pen: s.pen }, false)));
  }
}
