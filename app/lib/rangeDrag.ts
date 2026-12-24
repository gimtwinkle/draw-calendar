import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";

/** The day (data-date) under a point, looking through anything drawn on top (the period bars). */
const dayAt = (x: number, y: number) =>
  (
    document.elementsFromPoint(x, y).find((el) => el instanceof HTMLElement && el.dataset.date) as
      HTMLElement | undefined
  )?.dataset.date ?? null;

const HOLD_MS = 380; // a finger holds still this long, then drags
const SLOP = 10; // px a finger may wander while holding

/** Which part of a period's bar was grabbed: the whole bar (move it) or one end (stretch it). */
export type Grip = "move" | "start" | "end";

/** A bar being dragged: grabbed on day `from`, now over day `to`. */
export interface BarDrag {
  id: string;
  grip: Grip;
  from: string;
  to: string;
}

type Hold = {
  /** pick: drag out days for a new period; bar: move or stretch one */
  kind: "pick" | "bar";
  a: string;
  id?: string;
  grip?: Grip;
  x: number;
  y: number;
  on: boolean;
  mouse: boolean;
  timer: number;
};

/**
 * Dragging across the days: on empty days it picks a run of them (a new period schedule);
 * on a period's bar it moves the bar, and on either end of it, stretches or shrinks it.
 * A finger holds first (so it still scrolls and taps as usual); a mouse just drags.
 * While dragging, the page doesn't scroll, and letting go doesn't open the day (or the bar).
 */
export function useRangeDrag({
  onPick,
  onBar,
}: {
  onPick: (start: string, end: string) => void;
  onBar: (drag: BarDrag) => void;
}) {
  const [range, setRange] = useState<{ a: string; b: string } | null>(null);
  const [bar, setBar] = useState<BarDrag | null>(null);
  const st = useRef<Hold | null>(null);
  const endedAt = useRef(0);
  const lastDay = useRef<string | null>(null);
  const swallowClick = useRef(false);
  const cb = useRef({ onPick, onBar });
  useEffect(() => {
    cb.current = { onPick, onBar };
  });

  // A finger, once dragging, is followed by its touch events: the browser may stop sending
  // pointer events (a pointercancel) when it takes the touch for scrolling. They're heard on
  // the element first touched, which still gets them even if a re-render takes it off the page
  // (a bar's end, as the bar grows into the next row); and they're kept from scrolling.
  type Follow = { moveTo: (x: number, y: number) => void; finish: (x: number, y: number) => void };
  const live = useRef<Follow | null>(null);
  const follow = (el: EventTarget) => {
    const move = (e: Event) => {
      const t = (e as TouchEvent).touches[0];
      if (!st.current?.on) return;
      if (e.cancelable) e.preventDefault();
      if (t) live.current?.moveTo(t.clientX, t.clientY);
    };
    const end = (e: Event) => {
      const te = e as TouchEvent;
      if (te.touches.length) return;
      off();
      const t = te.changedTouches[0];
      if (st.current?.on) live.current?.finish(t?.clientX ?? -1, t?.clientY ?? -1);
    };
    const off = () => {
      el.removeEventListener("touchmove", move);
      el.removeEventListener("touchend", end);
      el.removeEventListener("touchcancel", end);
    };
    el.addEventListener("touchmove", move, { passive: false });
    el.addEventListener("touchend", end);
    el.addEventListener("touchcancel", end);
  };

  // the pages stop scrolling while something is dragged (SnapPager.module.css)
  const still = (on: boolean) => {
    if (on) document.documentElement.dataset.dragging = "";
    else delete document.documentElement.dataset.dragging;
  };

  const begin = () => {
    const s = st.current;
    if (!s) return;
    s.on = true;
    still(true);
    if (s.kind === "pick") setRange({ a: s.a, b: s.a });
    else setBar({ id: s.id!, grip: s.grip!, from: s.a, to: s.a });
    navigator.vibrate?.(10);
  };
  const stop = () => {
    if (st.current) window.clearTimeout(st.current.timer);
    st.current = null;
    still(false);
    setRange(null);
    setBar(null);
  };

  const moveTo = (x: number, y: number) => {
    const s = st.current;
    const d = dayAt(x, y);
    if (!s?.on || !d) return;
    lastDay.current = d;
    if (s.kind === "pick") setRange((r) => (r && r.b !== d ? { a: r.a, b: d } : r));
    else setBar((b) => (b && b.to !== d ? { ...b, to: d } : b));
  };
  const finish = (x: number, y: number) => {
    const s = st.current;
    if (!s) return;
    window.clearTimeout(s.timer);
    st.current = null;
    if (!s.on) return;
    still(false);
    const b = dayAt(x, y) ?? lastDay.current ?? s.a;
    setRange(null);
    setBar(null);
    endedAt.current = performance.now();
    // the tap that ends a drag doesn't open anything (some browsers send no click: let it go after a moment)
    swallowClick.current = true;
    window.setTimeout(() => (swallowClick.current = false), 400);
    if (s.kind === "pick") cb.current.onPick(s.a < b ? s.a : b, s.a < b ? b : s.a);
    else if (b !== s.a) cb.current.onBar({ id: s.id!, grip: s.grip!, from: s.a, to: b });
  };
  useEffect(() => {
    live.current = { moveTo, finish };
  });

  const handlers = {
    onPointerDown(e: PointerEvent) {
      if (e.button !== 0 || !e.isPrimary) return;
      const a = dayAt(e.clientX, e.clientY);
      if (!a) return;
      const target = e.target as HTMLElement;
      const barEl = target.closest<HTMLElement>("[data-bar]");
      const grip = (target.closest<HTMLElement>("[data-grip]")?.dataset.grip as Grip | undefined) ?? "move";
      const mouse = e.pointerType === "mouse";
      lastDay.current = a;
      if (!mouse) follow(e.target);
      st.current = {
        kind: barEl ? "bar" : "pick",
        a,
        id: barEl?.dataset.bar,
        grip,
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
          // moved before the hold: scrolling or swiping, not dragging
          if (Math.hypot(e.clientX - s.x, e.clientY - s.y) > SLOP) stop();
          return;
        }
      }
      if (s.mouse) moveTo(e.clientX, e.clientY); // fingers: followed by their touch events
    },
    onPointerUp(e: PointerEvent) {
      const s = st.current;
      if (!s) return;
      if (s.on && !s.mouse) return; // a dragging finger ends with its touchend
      finish(e.clientX, e.clientY);
    },
    onPointerCancel() {
      // the browser took the touch for scrolling: fine while dragging (touch events follow it); else it was a scroll
      if (!st.current?.on) stop();
    },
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
    /** the days picked so far (in drag order), while picking */
    range,
    /** the bar being moved or stretched */
    bar,
    handlers,
    /** dragging now, or just did: not a swipe */
    busy: () => !!st.current?.on || performance.now() - endedAt.current < 400,
  };
}
