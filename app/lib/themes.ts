import { L } from "./lang";

/**
 * Themes. A color theme only swaps the palette (the CSS variables in globals.css,
 * under html[data-theme=…]). A design theme also draws around the calendar and
 * may suggest a layout (the layout itself is a separate choice, see theme.ts).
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
  /** the character who lives in it: drawn around the calendar and on its days (ForestDecor, Characters) */
  friend?: "ebu" | "wari";
  desc?: string;
}

export const THEMES: Theme[] = [
  {
    id: "paper",
    get name() {
      return L("기본", "Classic");
    },
    kind: "color",
    price: 0,
    swatch: ["#fdf6f3", "#f07c76", "#fde0dd"],
  },
  {
    id: "blossom",
    get name() {
      return L("벚꽃", "Blossom");
    },
    kind: "color",
    price: 0,
    swatch: ["#f9f1f2", "#e8577e"],
  },
  {
    id: "lavender",
    get name() {
      return L("라벤더", "Lavender");
    },
    kind: "color",
    price: 0,
    swatch: ["#f3f1f9", "#7c5cff"],
  },
  {
    id: "mint",
    get name() {
      return L("민트", "Mint");
    },
    kind: "color",
    price: 0,
    swatch: ["#eef6f2", "#1fa37a"],
  },
  {
    id: "sky",
    get name() {
      return L("하늘", "Sky");
    },
    kind: "color",
    price: 0,
    swatch: ["#eef3f9", "#2f7de1"],
  },
  {
    id: "forest-ebu",
    get name() {
      return L("날짜숲의 에부", "Ebu in the Date Forest");
    },
    kind: "design",
    price: 0,
    swatch: ["#fdf2e8", "#ee8f8c", "#dbe3ab"],
    friend: "ebu",
    get desc() {
      return L("벚꽃 숲에서 노는 고양이 에부", "A playful cat among the cherry blossoms");
    },
  },
  {
    id: "forest-wari",
    get name() {
      return L("날짜숲의 와리", "Wari in the Date Forest");
    },
    kind: "design",
    price: 0,
    swatch: ["#eef2cd", "#ee8f8c", "#c9dc92"],
    friend: "wari",
    get desc() {
      return L("초록 숲을 돌보는 강아지 와리", "A puppy who looks after the green woods");
    },
  },
];

export const DEFAULT_THEME = "paper";

/** How the month page is laid out: the usual calendar grid, or day cards two to a row. */
export type Layout = "grid" | "week";
export const LAYOUTS: { id: Layout; name: string; desc: string }[] = [
  {
    id: "grid",
    get name() {
      return L("월", "Month");
    },
    get desc() {
      return L("한 달을 한눈에", "The whole month at a glance");
    },
  },
  {
    id: "week",
    get name() {
      return L("주", "Week");
    },
    get desc() {
      return L("토요일부터 다음 일요일까지 아홉 칸", "Nine days, Saturday to the next Sunday");
    },
  },
];
export const THEME_KEY = "draw-calendar:theme";
/** the calendar's text size (see textSize.ts); here so the early script can set it too */
export const TEXT_SIZE_KEY = "draw-calendar:textSize";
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
)};if(t&&c[t]){document.documentElement.setAttribute("data-theme",t);}var s=localStorage.getItem(${JSON.stringify(TEXT_SIZE_KEY)});if(s==="large"||s==="xlarge"){document.documentElement.setAttribute("data-size",s);}}catch(e){}})()`;
