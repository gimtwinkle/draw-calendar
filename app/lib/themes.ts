/**
 * Themes. A color theme only swaps the palette (the CSS variables in globals.css,
 * under html[data-theme=…]). A design theme also dresses up the month page and
 * suggests a layout (the layout itself is a separate choice, see theme.ts).
 * Some come free; later ones will be bought (`price` in won, 0 = free).
 */
export interface Theme {
  id: string;
  name: string;
  kind: "color" | "design";
  price: number;
  /** page color (also the browser bar), accent, and a third color for the preview */
  swatch: [string, string, string?];
  /** the layout switched to when this theme is picked */
  layout?: Layout;
  /** the snowy-night backdrop and ornaments on the month page */
  festive?: boolean;
  desc?: string;
}

export const THEMES: Theme[] = [
  {
    id: "paper",
    name: "기본",
    kind: "color",
    price: 0,
    swatch: ["#f6f4ef", "#ff7a45"],
  },
  {
    id: "blossom",
    name: "벚꽃",
    kind: "color",
    price: 0,
    swatch: ["#f9f1f2", "#e8577e"],
  },
  {
    id: "lavender",
    name: "라벤더",
    kind: "color",
    price: 0,
    swatch: ["#f3f1f9", "#7c5cff"],
  },
  {
    id: "mint",
    name: "민트",
    kind: "color",
    price: 0,
    swatch: ["#eef6f2", "#1fa37a"],
  },
  {
    id: "sky",
    name: "하늘",
    kind: "color",
    price: 0,
    swatch: ["#eef3f9", "#2f7de1"],
  },
  {
    id: "yearend",
    name: "연말",
    kind: "design",
    price: 0,
    swatch: ["#0f3b2e", "#c8102e", "#d4af37"],
    layout: "list2",
    festive: true,
    desc: "눈 내리는 밤, 하루하루가 카드로 놓여요",
  },
];

export const DEFAULT_THEME = "paper";

/** How the month page is laid out: the usual calendar grid, or day cards two to a row. */
export type Layout = "grid" | "list2";
export const LAYOUTS: { id: Layout; name: string; desc: string }[] = [
  { id: "grid", name: "달력", desc: "한 달을 한눈에" },
  { id: "list2", name: "2열 목록", desc: "날짜 카드가 두 줄로 쭉" },
];
export const THEME_KEY = "draw-calendar:theme";
/** Themes bought on this device. Purchases will live on the account once there's a store. */
export const THEMES_OWNED = "draw-calendar:themes-owned";

export function themeById(id: string | null | undefined): Theme {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}

export function ownsTheme(t: Theme): boolean {
  if (t.price === 0) return true;
  try {
    return (JSON.parse(localStorage.getItem(THEMES_OWNED) ?? "[]") as string[]).includes(t.id);
  } catch {
    return false;
  }
}

/**
 * Runs in <head> before the first paint, so a saved theme never flashes the default.
 * Kept tiny and self-contained: it can't import anything.
 */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem(${JSON.stringify(THEME_KEY)});var c=${JSON.stringify(
  Object.fromEntries(THEMES.map((t) => [t.id, t.swatch[0]])),
)};if(t&&c[t]){document.documentElement.setAttribute("data-theme",t);}}catch(e){}})()`;
