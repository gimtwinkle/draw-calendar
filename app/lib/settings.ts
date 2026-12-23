import { useSyncExternalStore } from "react";

/** Small on/off preferences, kept on this device. */
const listeners = new Set<() => void>();
const KEY = (name: string) => `draw-calendar:setting:${name}`;

export function getSetting(name: string, fallback: boolean): boolean {
  const v = localStorage.getItem(KEY(name));
  return v === null ? fallback : v === "1";
}

export function setSetting(name: string, on: boolean) {
  localStorage.setItem(KEY(name), on ? "1" : "0");
  listeners.forEach((l) => l());
}

export function useSetting(name: string, fallback: boolean): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => getSetting(name, fallback),
    () => fallback,
  );
}
