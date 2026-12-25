import { useEffect } from "react";

/**
 * What is really visible while the on-screen keyboard is up. `position: fixed` doesn't know about the keyboard,
 * so these are kept on <html> for CSS: --vv-top (how far the visible part has moved down) and
 * --vv-end (where it ends: the keyboard's top edge, or the bottom of the screen). [data-keyboard] while it is up.
 */
let started = false;

const heights = new Map<number, number>(); // the tallest the visible part has been, per screen width
let low = false; // much shorter than that now
let leftAt = -Infinity; // when a text field last lost the focus

const typing = () => {
  const a = document.activeElement as HTMLElement | null;
  return !!a && (a.isContentEditable || a.tagName === "INPUT" || a.tagName === "TEXTAREA");
};

/** The on-screen keyboard is up, or still sliding down. */
export const keyboardUp = () => low && (typing() || performance.now() - leftAt < 1000);

function start() {
  const vv = window.visualViewport;
  if (started || !vv) return;
  started = true;
  const root = document.documentElement.style;
  let was = "";
  const put = () => {
    const top = Math.max(0, Math.round(vv.offsetTop));
    const end = Math.round(vv.offsetTop + vv.height);
    if (was === `${top} ${end}`) return;
    was = `${top} ${end}`;
    root.setProperty("--vv-top", `${top}px`);
    root.setProperty("--vv-end", `${end}px`);
    const w = Math.round(vv.width);
    const tallest = Math.max(heights.get(w) ?? 0, vv.height);
    heights.set(w, tallest);
    low = tallest - vv.height > 120;
  };
  // The keyboard slides, and iOS tells only once: look at every frame for as long as it may move.
  let until = 0;
  let raf = 0;
  const mark = () => document.documentElement.toggleAttribute("data-keyboard", keyboardUp());
  const step = () => {
    put();
    mark();
    raf = performance.now() < until ? requestAnimationFrame(step) : 0;
  };
  const follow = () => {
    put();
    mark();
    until = performance.now() + 1100; // past the moment keyboardUp() gives a closing keyboard
    raf ||= requestAnimationFrame(step);
  };
  vv.addEventListener("resize", follow);
  vv.addEventListener("scroll", put);
  window.addEventListener("resize", follow);
  document.addEventListener("focusin", follow);
  document.addEventListener("focusout", () => {
    leftAt = performance.now();
    follow();
    // iOS sometimes leaves the page pushed up after the keyboard is gone, with its top out of sight
    window.setTimeout(() => {
      if (!typing() && vv.offsetTop > 0) window.scrollTo(window.scrollX, window.scrollY);
    }, 800);
  });
  put();
}

export function useVisibleArea() {
  useEffect(start, []);
}
