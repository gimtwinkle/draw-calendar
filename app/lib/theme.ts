import { useSyncExternalStore } from "react";
import { DEFAULT_THEME, THEMES, THEME_KEY as KEY, ownsTheme, themeById, type Theme } from "./themes";

export { THEMES, ownsTheme, type Theme } from "./themes";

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
  listeners.forEach((l) => l());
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
