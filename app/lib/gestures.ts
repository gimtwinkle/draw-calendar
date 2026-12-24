import { useEffect, useRef } from "react";

/**
 * Finger gestures for moving around the calendar.
 * - A quick one-finger swipe: left/right/up/down (the direction the finger moved).
 * - Pinching two fingers together: go one level out (day → month → year).
 *
 * Only fingers count: the Apple Pencil draws, it never navigates.
 * Nothing happens while a sheet or picker is open (anything marked `data-nogesture`),
 * while the page scrolled during the swipe, or when the swipe selected text.
 */
export type SwipeDir = "left" | "right" | "up" | "down";

type Options = {
  onSwipe?: (dir: SwipeDir) => void;
  onPinchIn?: () => void;
  /** checked when a finger goes down */
  disabled?: () => boolean;
};

const MIN_DIST = 60; // px the finger must travel
const MAX_TIME = 700; // ms; slower drags are scrolling or selecting
const AXIS_RATIO = 1.6; // the main direction must clearly win
const EDGE = 24; // px; swipes from the screen edge belong to the browser (back/forward)
const PINCH_IN = 0.7; // fingers end up at 70% of their starting distance or closer

const isStylus = (t: Touch) => (t as Touch & { touchType?: string }).touchType === "stylus";
const spread = (ts: TouchList) => Math.hypot(ts[0].clientX - ts[1].clientX, ts[0].clientY - ts[1].clientY);

export function useNavGestures(opts: Options) {
  const ref = useRef(opts);
  useEffect(() => {
    ref.current = opts;
  });

  useEffect(() => {
    type State =
      | { kind: "idle" }
      | { kind: "swipe"; x: number; y: number; t: number; scrolled: boolean; selection: string }
      | { kind: "pinch"; start: number; last: number }
      | { kind: "done" }; // wait for every finger to lift
    let s: State = { kind: "idle" };

    const blocked = (ev: TouchEvent) => {
      if (ref.current.disabled?.()) return true;
      if (document.querySelector("[data-nogesture]")) return true;
      return Array.from(ev.touches).some(isStylus);
    };
    const selectedText = () => {
      const sel = window.getSelection();
      return sel && !sel.isCollapsed ? sel.toString() : "";
    };

    const onStart = (ev: TouchEvent) => {
      if (blocked(ev)) {
        s = { kind: "done" };
        return;
      }
      if (ev.touches.length === 1 && s.kind === "idle") {
        const t = ev.touches[0];
        const nearEdge = t.clientX < EDGE || t.clientX > window.innerWidth - EDGE;
        s = nearEdge
          ? { kind: "done" }
          : { kind: "swipe", x: t.clientX, y: t.clientY, t: ev.timeStamp, scrolled: false, selection: selectedText() };
      } else if (ev.touches.length === 2 && (s.kind === "swipe" || s.kind === "idle")) {
        const d = spread(ev.touches);
        s = { kind: "pinch", start: d, last: d };
      } else {
        s = { kind: "done" };
      }
    };

    const onMove = (ev: TouchEvent) => {
      if (ev.touches.length >= 2) {
        // Our pinch, not the browser's page zoom.
        if (ev.cancelable) ev.preventDefault();
        if (s.kind === "pinch") s.last = spread(ev.touches);
      }
    };

    const onEnd = (ev: TouchEvent) => {
      if (ev.type === "touchcancel") {
        s = ev.touches.length === 0 ? { kind: "idle" } : { kind: "done" };
        return;
      }
      if (s.kind === "swipe" && ev.touches.length === 0) {
        const t = ev.changedTouches[0];
        const dx = t.clientX - s.x;
        const dy = t.clientY - s.y;
        const ax = Math.abs(dx);
        const ay = Math.abs(dy);
        const quick = ev.timeStamp - s.t < MAX_TIME;
        // Dragging out a new text selection is not a swipe.
        const now = selectedText();
        const selecting = now.trim() !== "" && now !== s.selection;
        if (quick && !s.scrolled && !selecting) {
          if (ax >= MIN_DIST && ax >= ay * AXIS_RATIO) ref.current.onSwipe?.(dx < 0 ? "left" : "right");
          else if (ay >= MIN_DIST && ay >= ax * AXIS_RATIO) ref.current.onSwipe?.(dy < 0 ? "up" : "down");
        }
      } else if (s.kind === "pinch" && ev.touches.length < 2) {
        if (s.last / s.start <= PINCH_IN) ref.current.onPinchIn?.();
        s = { kind: "done" };
      }
      if (ev.touches.length === 0) s = { kind: "idle" };
    };

    // Any scrolling during the swipe means the finger was scrolling the page.
    const onScroll = () => {
      if (s.kind === "swipe") s.scrolled = true;
    };
    // iOS Safari's own pinch-zoom.
    const noZoom = (ev: Event) => ev.preventDefault();

    document.addEventListener("touchstart", onStart, { passive: true });
    document.addEventListener("touchmove", onMove, { passive: false });
    document.addEventListener("touchend", onEnd, { passive: true });
    document.addEventListener("touchcancel", onEnd, { passive: true });
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    document.addEventListener("gesturestart", noZoom);
    return () => {
      document.removeEventListener("touchstart", onStart);
      document.removeEventListener("touchmove", onMove);
      document.removeEventListener("touchend", onEnd);
      document.removeEventListener("touchcancel", onEnd);
      document.removeEventListener("scroll", onScroll, { capture: true });
      document.removeEventListener("gesturestart", noZoom);
    };
  }, []);
}
