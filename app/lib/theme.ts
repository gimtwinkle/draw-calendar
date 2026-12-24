import { useSyncExternalStore } from "react";
import {
  DEFAULT_THEME,
  LAYOUTS,
  THEMES,
  THEME_KEY as KEY,
  ownsTheme,
  themeById,
  type Layout,
  type Theme,
} from "./themes";

export { LAYOUTS, THEMES, ownsTheme, type Layout, type Theme } from "./themes";

const LAYOUT_KEY = "draw-calendar:layout";

const listeners = new Set<() => void>();

function current(): string {
  try {
    const t = localStorage.getItem(KEY);
    return t && THEMES.some((x) => x.id === t) ? t : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

export function setTheme(id: string) {
  const t = themeById(id);
  if (!ownsTheme(t)) return;
  try {
    localStorage.setItem(KEY, t.id);
  } catch {}
  document.documentElement.setAttribute("data-theme", t.id);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", t.swatch[0]);
  if (t.layout) setLayout(t.layout); // a design theme comes with the layout it was made for
  listeners.forEach((l) => l());
}

function currentLayout(): Layout {
  try {
    const v = localStorage.getItem(LAYOUT_KEY);
    if (LAYOUTS.some((l) => l.id === v)) return v as Layout;
    return themeById(current()).layout ?? "grid"; // never chosen: what the theme suggests
  } catch {
    return "grid";
  }
}

export function setLayout(id: Layout) {
  try {
    localStorage.setItem(LAYOUT_KEY, id);
  } catch {}
  listeners.forEach((l) => l());
}

export function useLayout(): Layout {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    currentLayout,
    () => "grid",
  );
}

export function useTheme(): Theme {
  const id = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    current,
    () => DEFAULT_THEME,
  );
  return themeById(id);
}
