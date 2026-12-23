import s from "./textStyles.module.css";
import type { StyleKey } from "../lib/types";

export function textStyleClass(styles: StyleKey[]): string {
  return styles
    .filter((k) => k !== "sticker")
    .map((k) => s[k])
    .join(" ");
}
