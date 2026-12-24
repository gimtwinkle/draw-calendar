import type { ColorKey, StyleKey } from "./types";

export const COLORS: { key: ColorKey; label: string; hex: string }[] = [
  { key: "red", label: "빨강", hex: "#e0262b" },
  { key: "blue", label: "파랑", hex: "#2a6fdb" },
  { key: "green", label: "초록", hex: "#1f9d55" },
  { key: "orange", label: "주황", hex: "#f08c00" },
  { key: "purple", label: "보라", hex: "#8a4fd8" },
  { key: "pink", label: "분홍", hex: "#e64980" },
];

export const colorHex = (k: ColorKey) => COLORS.find((c) => c.key === k)?.hex ?? "#1b1b1f";

export type Group = "font" | "deco";
/** What the picker lists; "color" stands for whichever color-* is chosen. */
export type Option = { key: "thin" | "bold" | "color" | "highlight" | "pencil" | "sticker"; label: string };

export const FONT_OPTIONS: Option[] = [
  { key: "thin", label: "얇은 글씨" },
  { key: "bold", label: "두꺼운 글씨" },
];

export const DECO_OPTIONS: Option[] = [
  { key: "color", label: "색깔" },
  { key: "highlight", label: "형광펜" },
  { key: "pencil", label: "색연필" },
  { key: "sticker", label: "스티커" },
];

export const MAX_STYLES = 2;

export const STICKERS = ["⭐", "❤️", "✅", "📌", "🎉", "📚", "🏥", "✈️", "☕", "💊", "🎂", "🔥"];

const isColor = (k: StyleKey): k is `color-${ColorKey}` => k.startsWith("color-");
export const colorOf = (styles: StyleKey[]): ColorKey | null => {
  const c = styles.find(isColor);
  return c ? (c.slice(6) as ColorKey) : null;
};

/** 형광펜 and 색연필 both shade under the words, so only one of them at a time. */
const clashes = (a: StyleKey, b: StyleKey) =>
  (a === "highlight" && b === "pencil") || (a === "pencil" && b === "highlight");

/**
 * Up to two styles, any mix (one color, never 형광펜 with 색연필), in the order picked.
 * Older styles are written as today's: 빨간 두꺼운 → 두꺼운 + 빨강, 작은 서브 → 얇은.
 */
export function normalizeStyles(styles: StyleKey[]): StyleKey[] {
  const out: StyleKey[] = [];
  const add = (k: StyleKey) => {
    if (!groupOf(k) || out.includes(k)) return;
    if (isColor(k) && out.some(isColor)) return;
    if (out.some((o) => clashes(o, k))) return;
    out.push(k);
  };
  for (const k of styles) {
    if (k === "redBold") {
      add("bold");
      add("color-red");
    } else if (k === "sub") add("thin");
    else add(k);
  }
  return out.slice(0, MAX_STYLES);
}

export type ToggleResult = { ok: true; styles: StyleKey[] } | { ok: false; reason: "max" | "clash" };

/** Turn a style on or off (색깔 stands for any color). Says why when it can't be added. */
export function toggleStyle(styles: StyleKey[], key: StyleKey): ToggleResult {
  const cur = normalizeStyles(styles);
  const same = (k: StyleKey) => (isColor(key) ? isColor(k) : k === key);
  if (cur.some(same)) return { ok: true, styles: cur.filter((k) => !same(k)) };
  if (cur.some((k) => clashes(k, key))) return { ok: false, reason: "clash" };
  if (cur.length >= MAX_STYLES) return { ok: false, reason: "max" };
  return { ok: true, styles: [...cur, key] };
}

/** Whether an option is on (색깔: any color). */
export const hasStyle = (styles: StyleKey[], key: Option["key"]) =>
  normalizeStyles(styles).some((k) => (key === "color" ? isColor(k) : k === key));

/** Swap the color, keeping the rest. */
export const withColor = (styles: StyleKey[], c: ColorKey): StyleKey[] =>
  normalizeStyles(styles).map((k) => (isColor(k) ? (`color-${c}` as StyleKey) : k));

export function groupOf(k: StyleKey): Group | null {
  if (k === "thin" || k === "bold") return "font";
  if (k === "highlight" || k === "pencil" || k === "sticker" || isColor(k)) return "deco";
  return null;
}

function keyLabel(k: StyleKey): string {
  if (isColor(k)) return COLORS.find((c) => `color-${c.key}` === k)?.label + " 글씨";
  return [...FONT_OPTIONS, ...DECO_OPTIONS].find((o) => o.key === k)?.label ?? "";
}

/** "두꺼운 글씨 + 빨강 글씨"; nothing chosen means plain text. */
export function styleLabel(styles: StyleKey[]): string {
  const names = normalizeStyles(styles).map(keyLabel).filter(Boolean);
  return names.length ? names.join(" + ") : "기본 글씨";
}

// ---------- handwriting pens ----------

export interface PenStyle {
  color: string;
  size: number;
  highlighter?: boolean;
  /** colored pencil: grainy, a little see-through */
  pencil?: boolean;
}

/** The pen is one choice at a time. [] is the plain black pen. */
export const PEN_OPTIONS: { key: StyleKey | "normal"; label: string }[] = [
  { key: "normal", label: "검정 펜" },
  { key: "thin", label: "얇은 펜" },
  { key: "bold", label: "두꺼운 펜" },
  { key: "color-red", label: "색깔 펜" },
  { key: "highlight", label: "형광펜" },
  { key: "pencil", label: "색연필" },
  { key: "sticker", label: "스티커 도장 (톡 찍기)" },
];

export function penFor(styles: StyleKey[]): PenStyle {
  const k = normalizeStyles(styles);
  const color = colorOf(k);
  if (k.includes("highlight")) return { color: "#ffe14d", size: 30, highlighter: true };
  if (k.includes("pencil")) return { color: "#3f7be0", size: 10, pencil: true };
  if (color) return { color: colorHex(color), size: k.includes("bold") ? 9 : k.includes("thin") ? 3 : 5 };
  if (k.includes("bold")) return { color: "#1b1b1f", size: 9 };
  if (k.includes("thin")) return { color: "#3b3e45", size: 3 };
  return { color: "#1b1b1f", size: 5 };
}
