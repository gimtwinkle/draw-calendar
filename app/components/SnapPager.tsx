"use client";

import { useEffect, useLayoutEffect, useRef, type ReactElement } from "react";
import css from "./SnapPager.module.css";

const SLOP = 10; // px before a finger counts as dragging (the same as rangeDrag.ts, whose hold ends there)
const FLICK = 0.2; // px/ms: letting go faster than this turns the page, however short the way
const FAR = 0.22; // of the height: dragged this far, it turns even when let go slowly
const LAND = "transform 240ms cubic-bezier(0.16, 1, 0.3, 1)"; // most of the way at once, then a soft landing

/**
 * Pages stacked up and down, moved with a finger: dragging shows the next page coming up from below, letting go
 * turns one page. The page turns the moment the finger lifts (`onMove`; the caller moves `at` along), and only the
 * picture glides after it, so the next flick can come right away: it takes over from wherever the glide is.
 * Three pages exist (before, this, after). Each keeps its own element while it moves through them (by `key`).
 */
export default function SnapPager({
  at,
  page,
  onMove,
  className,
}: {
  /** what the middle page shows (a month, a week); changing it re-centers */
  at: string;
  /** a page, with a key of its own: -1 before, 0 this one, 1 after */
  page: (offset: -1 | 0 | 1) => ReactElement;
  onMove: (step: -1 | 1) => void;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  /** turned by hand, `at` still to follow: the way the pages went */
  const turned = useRef<-1 | 0 | 1>(0);
  const onMoveRef = useRef(onMove);
  useEffect(() => {
    onMoveRef.current = onMove;
  });

  // `at` moved along. By hand: everything on screen stays where it was (one page over now) and glides home.
  useLayoutEffect(() => {
    const el = track.current;
    if (!el) return;
    const step = turned.current;
    turned.current = 0;
    if (step) {
      const h = el.clientHeight;
      place(el, Math.max(-h, Math.min(h, offset(el) + step * h)));
      glide(el);
    } else place(el, 0);
  }, [at]);

  useEffect(() => {
    const el = box.current;
    const tr = track.current;
    if (!el || !tr) return;
    const turn = (step: -1 | 1) => {
      if (turned.current) return; // the last one isn't on screen yet
      place(tr, offset(tr)); // hold still until the new page is in
      turned.current = step;
      onMoveRef.current(step);
    };

    // --- a finger ---
    type Drag = { x: number; y: number; from: number; on: boolean; seen: { y: number; t: number }[] };
    let d: Drag | null = null;
    const letGo = () => {
      if (d) glide(tr);
      d = null;
    };
    const onStart = (e: TouchEvent) => {
      if (e.touches.length > 1) return letGo(); // a pinch
      const t = e.touches[0];
      d = { x: t.clientX, y: t.clientY, from: 0, on: false, seen: [{ y: t.clientY, t: e.timeStamp }] };
    };
    const onTouchMove = (e: TouchEvent) => {
      if (!d) return;
      if ("dragging" in document.documentElement.dataset) return letGo(); // days or a bar are being dragged
      const t = e.touches[0];
      if (!d.on) {
        const [dx, dy] = [Math.abs(t.clientX - d.x), Math.abs(t.clientY - d.y)];
        if (Math.max(dx, dy) <= SLOP) return;
        if (dx > dy) return void (d = null); // sideways: a swipe (gestures.ts)
        d.on = true;
        d.from = offset(tr); // catch it, wherever it has glided to
        d.y = t.clientY;
      }
      if (e.cancelable) e.preventDefault();
      d.seen = [...d.seen.filter((s) => e.timeStamp - s.t < 90), { y: t.clientY, t: e.timeStamp }];
      const h = tr.clientHeight;
      place(tr, Math.max(-h, Math.min(h, d.from + t.clientY - d.y)));
    };
    const onEnd = (e: TouchEvent) => {
      const was = d;
      d = null;
      if (!was?.on) return;
      const last = was.seen[was.seen.length - 1];
      const first = was.seen[0];
      // a finger that rested before lifting has no speed left
      const speed = e.type === "touchcancel" || e.timeStamp - last.t > 90 ? 0 : (last.y - first.y) / Math.max(8, last.t - first.t);
      const went = last.y - was.y;
      const far = Math.abs(went) > tr.clientHeight * FAR;
      const dir = Math.abs(speed) > FLICK ? Math.sign(speed) : far && e.type !== "touchcancel" ? Math.sign(went) : 0;
      // pulled back the other way before letting go: stay
      if (dir && dir === Math.sign(went)) turn(dir < 0 ? 1 : -1);
      else glide(tr);
    };

    // --- a mouse wheel or trackpad: one page per turn ---
    // A wheel notch comes as a burst of events, and a trackpad keeps sending them while it glides. So after a turn
    // the wheel has to rest a moment, or be pushed anew: harder again, the other way, or notch after notch.
    const w = { last: 0, sum: 0, hold: false, at: 0, dir: 0, low: 0, prev: 0 };
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return; // zooming, or sideways
      e.preventDefault();
      const now = performance.now();
      const gap = now - w.last;
      const dy = e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? el.clientHeight : 1);
      const size = Math.abs(dy);
      w.last = now;
      if (w.hold) {
        const anew =
          now - w.at > 260 &&
          ((size > 30 && size > w.low * 2.5) || // glided down, then up again
            (size > 20 && Math.sign(dy) !== w.dir) ||
            (size >= 100 && dy === w.prev)); // a wheel's notches are all alike
        w.low = Math.min(w.low, size);
        w.prev = dy;
        if (gap < 160 && !anew) return;
        w.hold = false;
        w.sum = 0;
      }
      if (gap > 160) w.sum = 0;
      w.sum += dy;
      if (Math.abs(w.sum) < 30) return; // a light touch on the trackpad
      Object.assign(w, { hold: true, at: now, dir: Math.sign(w.sum), low: size, prev: dy });
      turn(w.sum > 0 ? 1 : -1);
      w.sum = 0;
    };

    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", onEnd);
    el.addEventListener("touchcancel", onEnd);
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onEnd);
      el.removeEventListener("wheel", onWheel);
    };
  }, []);

  return (
    <div className={`${css.pager} ${className ?? ""}`} ref={box} data-pager>
      <div className={css.track} ref={track}>
        {([-1, 0, 1] as const).map((n) => {
          const el = page(n);
          return (
            <div key={el.key ?? n} className={css.slot} aria-hidden={n !== 0 || undefined} inert={n !== 0 || undefined}>
              {el}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** How far the pages are from home right now (px, also in the middle of a glide). At home the middle page shows. */
function offset(el: HTMLElement): number {
  const t = getComputedStyle(el).transform;
  return t === "none" ? 0 : new DOMMatrixReadOnly(t).m42 + el.clientHeight;
}
function place(el: HTMLElement, y: number) {
  el.style.transition = "none";
  el.style.transform = y ? `translateY(calc(-100% + ${y}px))` : "";
}
function glide(el: HTMLElement) {
  void el.offsetHeight; // start from where it is
  el.style.transition = LAND;
  el.style.transform = "";
}
