"use client";

import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import css from "./SnapPager.module.css";

/**
 * Pages stacked up and down, scrolled with a finger: dragging shows the next page coming up
 * from below, letting go snaps to a whole page (one at a time, however hard the flick).
 * Only three pages exist (before, this, after). After a snap to an outer one, `onMove` says
 * which way; the caller moves `at` along and the pages re-center on it without a visible jump.
 */
export default function SnapPager({
  at,
  page,
  onMove,
  className,
}: {
  /** what the middle page shows (a month, a week); changing it re-centers */
  at: string;
  /** a page: -1 before, 0 this one, 1 after */
  page: (offset: -1 | 0 | 1) => ReactNode;
  onMove: (step: -1 | 1) => void;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  // the wheel, kept across pages: when it last moved, how far since, and whether it has to rest
  const wheel = useRef({ last: 0, sum: 0, hold: false });
  const onMoveRef = useRef(onMove);
  useEffect(() => {
    onMoveRef.current = onMove;
  });

  // On the middle page whenever `at` changes.
  useLayoutEffect(() => {
    const el = box.current;
    if (el) el.scrollTop = el.clientHeight;
  }, [at]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    // ...and when the box resizes (rotation, the today strip opening).
    const ro = new ResizeObserver(() => (el.scrollTop = el.clientHeight));
    ro.observe(el);
    let t = 0;
    let moved = false;
    // Settled on a page? (scrollend where there is one, else a quiet moment after the last scroll)
    const settle = () => {
      window.clearTimeout(t);
      const h = el.clientHeight;
      const n = Math.round(el.scrollTop / h);
      if (moved || n === 1 || Math.abs(el.scrollTop - n * h) > 2) return;
      moved = true; // once per `at`
      onMoveRef.current(n === 0 ? -1 : 1);
    };
    const onScroll = () => {
      window.clearTimeout(t);
      t = window.setTimeout(settle, 140);
    };
    // A mouse wheel or trackpad: one page per turn. A wheel notch comes as a burst of events
    // (a trackpad keeps sending them while it glides), so after a turn the wheel has to rest a
    // moment before it can turn another page.
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return; // zooming, or sideways
      e.preventDefault();
      const w = wheel.current;
      const now = performance.now();
      const gap = now - w.last;
      w.last = now;
      if (w.hold) {
        if (gap < 220) return;
        w.hold = false;
      }
      if (gap > 220) w.sum = 0;
      w.sum += e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? el.clientHeight : 1);
      if (Math.abs(w.sum) < 30) return; // a light touch on the trackpad
      w.hold = true;
      el.scrollTo({ top: w.sum > 0 ? 2 * el.clientHeight : 0, behavior: "smooth" });
      w.sum = 0;
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("scrollend", settle);
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      ro.disconnect();
      window.clearTimeout(t);
      el.removeEventListener("scroll", onScroll);
      el.removeEventListener("scrollend", settle);
      el.removeEventListener("wheel", onWheel);
    };
  }, [at]);

  return (
    <div className={`${css.pager} ${className ?? ""}`} ref={box}>
      {([-1, 0, 1] as const).map((n) => (
        <div key={n} className={css.slot} aria-hidden={n !== 0 || undefined} inert={n !== 0 || undefined}>
          {page(n)}
        </div>
      ))}
    </div>
  );
}
