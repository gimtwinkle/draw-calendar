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

/** Older styles written as today's: 빨간 두꺼운 → 두꺼운 + 빨강, 작은 서브 → 얇은. */
export function normalizeStyles(styles: StyleKey[]): StyleKey[] {
  const out: StyleKey[] = [];
  for (const k of styles) {
    if (k === "redBold") out.push("bold", "color-red");
    else if (k === "sub") out.push("thin");
    else if (k !== "normal") out.push(k);
  }
  const font = out.find((k) => k === "thin" || k === "bold");
  const deco = out.find((k) => groupOf(k) === "deco");
  return [font, deco].filter(Boolean) as StyleKey[];
}

export function groupOf(k: StyleKey): Group | null {
  if (k === "thin" || k === "bold") return "font";
  if (k === "highlight" || k === "pencil" || k === "sticker" || isColor(k)) return "deco";
  return null;
}

/** The chosen key of a group (color-* counts as "color"). */
export function pickedIn(styles: StyleKey[], g: Group): Option["key"] | null {
  const k = normalizeStyles(styles).find((x) => groupOf(x) === g);
  if (!k) return null;
  return isColor(k) ? "color" : (k as Option["key"]);
}

/** Choose `key` for its group (replacing that group's choice), or clear it if it was chosen. */
export function pickStyle(styles: StyleKey[], g: Group, key: StyleKey | null): StyleKey[] {
  const rest = normalizeStyles(styles).filter((k) => groupOf(k) !== g);
  const next = key ? [...rest, key] : rest;
  // keep 글씨 first, then 꾸미기
  return next.sort((a, b) => (groupOf(a) === "font" ? -1 : 0) - (groupOf(b) === "font" ? -1 : 0));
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
