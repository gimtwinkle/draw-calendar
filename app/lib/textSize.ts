import { useSyncExternalStore } from "react";
import { TEXT_SIZE_KEY as KEY } from "./themes";
import { L } from "./lang";

/**
 * How big the calendar's writing is: the day numbers and what's written under them.
 * Picked in 테마.
 * "large" / "xlarge" go on <html> as data-size; the month and week styles grow with it.
 */
export type TextSize = "normal" | "large" | "xlarge";

export const TEXT_SIZES: { id: TextSize; name: string; desc: string }[] = [
  {
    id: "normal",
    get name() {
      return L("1번 기본", "1 Normal");
    },
    get desc() {
      return L("한 달이 한눈에", "The month at a glance");
    },
  },
  {
    id: "large",
    get name() {
      return L("2번 크게", "2 Large");
    },
    get desc() {
      return L("글씨가 또렷하게", "Clearer words");
    },
  },
  {
    id: "xlarge",
    get name() {
      return L("3번 아주 크게", "3 Extra large");
    },
    get desc() {
      return L("멀리서도 잘 보이게", "Easy to read from afar");
    },
  },
];

/** The sizes in a month cell, for the picker's samples: [day number, writing] in px. */
export const SAMPLE: Record<TextSize, { phone: [number, number]; wide: [number, number] }> = {
  normal: { phone: [12, 12], wide: [14, 13] },
  large: { phone: [16, 15], wide: [18, 15.5] },
  xlarge: { phone: [19, 17], wide: [21, 17.5] },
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
