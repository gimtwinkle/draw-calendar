import { useSyncExternalStore } from "react";

/**
 * Handwriting is for tablets only (iPad + Apple Pencil, Android tablets).
 * Phones and computers still show handwriting, they just can't draw.
 * `?pad=1` in the address forces it on, for testing on a computer.
 */
function detectPad(): boolean {
  if (new URLSearchParams(location.search).has("pad")) return true;
  const touch = navigator.maxTouchPoints > 1;
  const ua = navigator.userAgent;
  // iPadOS Safari introduces itself as a Mac, but Macs have no touch screen.
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && touch)) return true;
  return touch && Math.min(screen.width, screen.height) >= 600;
}

let cached: boolean | null = null;
export const getPad = () => (cached ??= detectPad());
const noop = () => () => {};

export function useIsPad(): boolean {
  return useSyncExternalStore(noop, getPad, () => false);
}

/** Phone-sized screen (the narrow layout). */
const PHONE = "(max-width: 699px)";
const watchPhone = (l: () => void) => {
  const m = window.matchMedia(PHONE);
  m.addEventListener("change", l);
  return () => m.removeEventListener("change", l);
};

export function useIsPhone(): boolean {
  return useSyncExternalStore(watchPhone, () => window.matchMedia(PHONE).matches, () => false);
}

/** A touch screen (phones, tablets): swiping works. */
export const getTouch = () => typeof navigator !== "undefined" && navigator.maxTouchPoints > 0;

/** Same as getTouch, in React: computers (no touch screen) get keyboard shortcuts instead of some buttons. */
export function useIsTouch(): boolean {
  return useSyncExternalStore(noop, getTouch, () => true);
}

/** Same as useIsPhone, outside React. */
export const getPhone = () => typeof window !== "undefined" && window.matchMedia(PHONE).matches;
