/**
 * Themes. A color theme only swaps the palette (the CSS variables in globals.css,
 * under html[data-theme=…]). A design theme also brings its own month layout.
 * Some come free; later ones will be bought (`price` in won, 0 = free).
 */
export interface Theme {
  id: string;
  name: string;
  kind: "color" | "design";
  price: number;
  /** page color (also the browser bar), accent, and a third color for the preview */
  swatch: [string, string, string?];
  /** how the month is laid out; the usual grid when left out */
  layout?: "cards";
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
    layout: "cards",
    desc: "눈 내리는 밤, 하루하루가 카드로 놓여요",
  },
];

export const DEFAULT_THEME = "paper";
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

