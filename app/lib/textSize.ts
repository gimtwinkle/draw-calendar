import { useSyncExternalStore } from "react";
import { TEXT_SIZE_KEY as KEY } from "./themes";

/**
 * How big the calendar's writing is: the day numbers and what's written under them.
 * Picked on the first start (the tutorial's welcome card), changeable in 테마.
 * "large" / "xlarge" go on <html> as data-size; the month and week styles grow with it.
 */
export type TextSize = "normal" | "large" | "xlarge";

export const TEXT_SIZES: { id: TextSize; name: string; desc: string }[] = [
  { id: "normal", name: "1번 기본", desc: "한 달이 한눈에" },
  { id: "large", name: "2번 크게", desc: "글씨가 또렷하게" },
  { id: "xlarge", name: "3번 아주 크게", desc: "멀리서도 잘 보이게" },
];

/** The sizes in a month cell, for the picker's samples: [day number, writing] in px. */
export const SAMPLE: Record<TextSize, { phone: [number, number]; wide: [number, number] }> = {
  normal: { phone: [12, 10], wide: [14, 13] },
  large: { phone: [16, 12.5], wide: [18, 15.5] },
  xlarge: { phone: [19, 14.5], wide: [21, 17.5] },
};

const listeners = new Set<() => void>();

function current(): TextSize {
  try {
    const v = localStorage.getItem(KEY);
    return v === "large" || v === "xlarge" ? v : "normal";
  } catch {
    return "normal";
  }
}

export function setTextSize(size: TextSize) {
  try {
    localStorage.setItem(KEY, size);
  } catch {}
  if (size !== "normal") document.documentElement.setAttribute("data-size", size);
  else document.documentElement.removeAttribute("data-size");
  listeners.forEach((l) => l());
}

export function useTextSize(): TextSize {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    current,
    () => "normal",
  );
}
