import { useEffect } from "react";

/**
 * What is really visible while the on-screen keyboard is up. `position: fixed` doesn't know about the keyboard,
 * so these are kept on <html> for CSS: --vv-top (how far the visible part has moved down) and
 * --vv-end (where it ends: the keyboard's top edge, or the bottom of the screen).
 */
let started = false;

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
  };
  // The keyboard slides, and iOS tells only once: look at every frame for as long as it may move.
  let until = 0;
  let raf = 0;
  const step = () => {
    put();
    raf = performance.now() < until ? requestAnimationFrame(step) : 0;
  };
  const follow = () => {
    put();
    until = performance.now() + 700;
    raf ||= requestAnimationFrame(step);
  };
  vv.addEventListener("resize", follow);
  vv.addEventListener("scroll", put);
  window.addEventListener("resize", follow);
  document.addEventListener("focusin", follow);
  document.addEventListener("focusout", follow);
  put();
}

export function useVisibleArea() {
  useEffect(start, []);
}
