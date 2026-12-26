import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";

/** The day (data-date) under a point, looking through anything drawn on top (the period bars). */
const dayAt = (x: number, y: number) =>
  (
    document.elementsFromPoint(x, y).find((el) => el instanceof HTMLElement && el.dataset.date) as
      HTMLElement | undefined
  )?.dataset.date ?? null;

const HOLD_MS = 380; // a finger holds still this long, then drags
const MOUSE_HOLD_MS = 550; // a mouse button held down on a day
const END_HOLD_MS = 180; // on an end of a bar, less: dragging sideways starts right away there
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

/**
 * The bar under a finger and which part of it. Bars are thinner than a fingertip, so one just beside counts too;
 * of a bar's width up to a third on each side is its end. `x`,`y`: the point to go by from here on, in the middle of
 * the end day, so stretching and shrinking both take half a day's width.
 */
function touchedBar(grid: Element, x: number, y: number): { id: string; grip: Grip; x: number; y: number } | null {
  let best: { el: HTMLElement; r: DOMRect; off: number } | null = null;
  for (const el of grid.querySelectorAll<HTMLElement>("[data-bar]")) {
    const r = el.getBoundingClientRect();
    const dx = Math.max(r.left - x, x - r.right, 0);
    const dy = Math.max(r.top - y, y - r.bottom, 0);
    if (dx > 14 || dy > 10) continue;
    // past a side where the bar runs on from or into another row, there's no end to grab
    if (x < r.left && !el.querySelector("[data-grip=start]")) continue;
    if (x > r.right && !el.querySelector("[data-grip=end]")) continue;
    const off = dx + dy * 2;
    if (!best || off < best.off) best = { el, r, off };
  }
  if (!best) return null;
  const { el, r } = best;
  const id = el.dataset.bar!;
  const reach = Math.min(30, r.width / 3);
  const midY = r.top + r.height / 2;
  const cell = (at: number) =>
    document
      .elementsFromPoint(at, midY)
      .find((q) => q instanceof HTMLElement && q.dataset.date)
      ?.getBoundingClientRect();
  for (const [grip, near, at] of [
    ["start", x - r.left < reach, r.left + 4],
    ["end", r.right - x < reach, r.right - 4],
  ] as const) {
    if (!near || !el.querySelector(`[data-grip=${grip}]`)) continue;
    const c = cell(at);
    if (c) return { id, grip, x: c.left + c.width / 2, y: midY };
  }
  // beside the bar, and not at an end: that's the day, not the bar
  return y >= r.top - 4 && y <= r.bottom + 4 ? { id, grip: "move", x, y } : null;
}

type Hold = {
  /** pick: drag out days for a new period; bar: move or stretch one */
  kind: "pick" | "bar";
  a: string;
  id?: string;
  grip?: Grip;
  x: number;
  y: number;
  /** from the finger to the point that counts */
  ox: number;
  oy: number;
  on: boolean;
  mouse: boolean;
  timer: number;
};

/**
 * Dragging across the days: on empty days it picks a run of them (a new period schedule);
 * on a period's bar it moves the bar, and on either end of it, stretches or shrinks it.
 * A finger holds first (so it still scrolls and taps as usual), except sideways on an end; a mouse just drags.
 * While dragging, the page doesn't scroll, and letting go doesn't open the day (or the bar).
 */
export function useRangeDrag({
  onPick,
  onHold,
  onBar,
}: {
  onPick: (start: string, end: string) => void;
  /** held a day down and let go right there */
  onHold: (day: string) => void;
  onBar: (drag: BarDrag) => void;
}) {
  const [range, setRange] = useState<{ a: string; b: string } | null>(null);
  const [bar, setBar] = useState<BarDrag | null>(null);
  const st = useRef<Hold | null>(null);
  const endedAt = useRef(0);
  const lastDay = useRef<string | null>(null);
  const swallowClick = useRef(false);
  const cb = useRef({ onPick, onHold, onBar });
  useEffect(() => {
    cb.current = { onPick, onHold, onBar };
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
      if (t) early(t.clientX, t.clientY);
      if (!st.current?.on) return;
      if (e.cancelable) e.preventDefault();
      if (t) live.current?.moveTo(t.clientX, t.clientY);
    };
    const end = (e: Event) => {
      const te = e as TouchEvent;
      if (te.touches.length) return;
      off();
      const t = te.changedTouches[0];
      // no click after it: whatever opens now lies under this finger
      if (st.current?.on && e.cancelable) e.preventDefault();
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

  /** A finger dragging an end of a bar sideways: no need to hold first. */
  const early = (x: number, y: number) => {
    const s = st.current;
    if (!s || s.on || s.mouse || s.kind !== "bar" || s.grip === "move") return;
    const dx = Math.abs(x - s.x);
    if (dx < 5 || dx < Math.abs(y - s.y)) return;
    window.clearTimeout(s.timer);
    begin();
  };

  const moveTo = (x: number, y: number) => {
    const s = st.current;
    if (!s?.on) return;
    const d = dayAt(x + s.ox, y + s.oy);
    if (!d) return;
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
    const b = dayAt(x + s.ox, y + s.oy) ?? lastDay.current ?? s.a;
    setRange(null);
    setBar(null);
    endedAt.current = performance.now();
    // the tap that ends a drag doesn't open anything (some browsers send no click: let it go after a moment)
    swallowClick.current = true;
    window.setTimeout(() => (swallowClick.current = false), 400);
    if (s.kind === "pick" && b === s.a) cb.current.onHold(b);
    else if (s.kind === "pick") cb.current.onPick(s.a < b ? s.a : b, s.a < b ? b : s.a);
    else if (b !== s.a) cb.current.onBar({ id: s.id!, grip: s.grip!, from: s.a, to: b });
  };
  useEffect(() => {
    live.current = { moveTo, finish };
  });

  const handlers = {
    onPointerDown(e: PointerEvent) {
      if (e.button !== 0 || !e.isPrimary) return;
      const mouse = e.pointerType === "mouse";
      const target = e.target as HTMLElement;
      const [x, y] = [e.clientX, e.clientY];
      let hit: ReturnType<typeof touchedBar>;
      if (mouse) {
        const id = target.closest<HTMLElement>("[data-bar]")?.dataset.bar;
        const grip = (target.closest<HTMLElement>("[data-grip]")?.dataset.grip as Grip | undefined) ?? "move";
        hit = id ? { id, grip, x, y } : null;
      } else hit = touchedBar(e.currentTarget as Element, x, y);
      const a = dayAt(hit?.x ?? x, hit?.y ?? y);
      if (!a) return;
      lastDay.current = a;
      if (st.current) window.clearTimeout(st.current.timer);
      if (!mouse) follow(e.target);
      st.current = {
        kind: hit ? "bar" : "pick",
        a,
        id: hit?.id,
        grip: hit?.grip,
        x,
        y,
        ox: hit ? hit.x - x : 0,
        oy: hit ? hit.y - y : 0,
        on: false,
        mouse,
        timer: mouse
          ? hit
            ? 0
            : window.setTimeout(begin, MOUSE_HOLD_MS)
          : window.setTimeout(begin, hit && hit.grip !== "move" ? END_HOLD_MS : HOLD_MS),
      };
    },
    onPointerMove(e: PointerEvent) {
      const s = st.current;
      if (!s) return;
      const d = dayAt(e.clientX, e.clientY);
      if (!s.on) {
        if (s.mouse) {
          if (!(e.buttons & 1)) return stop();
          if (d && d !== s.a) {
            window.clearTimeout(s.timer);
            begin();
          }
          else return;
        } else {
          early(e.clientX, e.clientY);
          if (s.on) return;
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
