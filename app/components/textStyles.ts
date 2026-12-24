import s from "./textStyles.module.css";
import type { StyleKey } from "../lib/types";

/** CSS classes for a run's styles. 얇은 + 두꺼운 together show as 두꺼운. */
export function textStyleClass(styles: StyleKey[]): string {
  const bold = styles.includes("bold");
  return styles
    .filter((k) => k !== "sticker" && !(bold && k === "thin"))
    .map((k) => s[k])
    .join(" ");
}
