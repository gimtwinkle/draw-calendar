import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";

/** The day (data-date) under a point, looking through anything drawn on top (the period bars). */
const dayAt = (x: number, y: number) =>
  (
    document.elementsFromPoint(x, y).find((el) => el instanceof HTMLElement && el.dataset.date) as
      HTMLElement | undefined
  )?.dataset.date ?? null;

const HOLD_MS = 380; // a finger holds still this long, then drags out the days
const SLOP = 10; // px a finger may wander while holding

/**
 * Dragging across days picks a run of them (for a period schedule).
 * A finger holds on a day first (so it still scrolls and taps as usual); a mouse just drags.
 * While picking, the page doesn't scroll and the day under the finger doesn't open.
 */
export function useRangeDrag(onPick: (start: string, end: string) => void) {
  const [range, setRange] = useState<{ a: string; b: string } | null>(null);
  const st = useRef<{ a: string; x: number; y: number; on: boolean; mouse: boolean; timer: number } | null>(null);
  const endedAt = useRef(0);
  const swallowClick = useRef(false);
  const onPickRef = useRef(onPick);
  useEffect(() => {
    onPickRef.current = onPick;
  });

  // Picking: keep the finger's moves from scrolling the page.
  useEffect(() => {
    const block = (e: TouchEvent) => {
      if (st.current?.on && e.cancelable) e.preventDefault();
    };
    document.addEventListener("touchmove", block, { passive: false });
    return () => document.removeEventListener("touchmove", block);
  }, []);

  const begin = () => {
    const s = st.current;
    if (!s) return;
    s.on = true;
    setRange({ a: s.a, b: s.a });
    navigator.vibrate?.(10);
  };
  const stop = () => {
    if (st.current) window.clearTimeout(st.current.timer);
    st.current = null;
    setRange(null);
  };

  const handlers = {
    onPointerDown(e: PointerEvent) {
      if (e.button !== 0 || !e.isPrimary) return;
      const a = dayAt(e.clientX, e.clientY);
      if (!a) return;
      const mouse = e.pointerType === "mouse";
      st.current = {
        a,
        x: e.clientX,
        y: e.clientY,
        on: false,
        mouse,
        timer: mouse ? 0 : window.setTimeout(begin, HOLD_MS),
      };
    },
    onPointerMove(e: PointerEvent) {
      const s = st.current;
      if (!s) return;
      const d = dayAt(e.clientX, e.clientY);
      if (!s.on) {
        if (s.mouse) {
          if (!(e.buttons & 1)) return stop();
          if (d && d !== s.a) begin();
          else return;
        } else {
          // moved before the hold: scrolling or swiping, not picking
          if (Math.hypot(e.clientX - s.x, e.clientY - s.y) > SLOP) stop();
          return;
        }
      }
      if (d) setRange((r) => (r && r.b !== d ? { a: r.a, b: d } : r));
    },
    onPointerUp(e: PointerEvent) {
      const s = st.current;
      if (!s) return;
      window.clearTimeout(s.timer);
      st.current = null;
      if (!s.on) return;
      const b = dayAt(e.clientX, e.clientY) ?? s.a;
      setRange(null);
      endedAt.current = performance.now();
      // the tap that ends a pick doesn't open the day (some browsers send no click: let it go after a moment)
      swallowClick.current = true;
      window.setTimeout(() => (swallowClick.current = false), 400);
      onPickRef.current(s.a < b ? s.a : b, s.a < b ? b : s.a);
    },
    onPointerCancel: stop,
    onClickCapture(e: MouseEvent) {
      if (!swallowClick.current) return;
      swallowClick.current = false;
      e.preventDefault();
      e.stopPropagation();
    },
    // no long-press menu or link preview, no dragging the link itself
    onContextMenu(e: MouseEvent) {
      if (st.current) e.preventDefault();
    },
    onDragStart(e: MouseEvent) {
      e.preventDefault();
    },
  };

  return {
    /** the days picked so far (in drag order), while dragging */
    range,
    handlers,
    /** picking now, or just did: not a swipe */
    busy: () => !!st.current?.on || performance.now() - endedAt.current < 400,
  };
}
