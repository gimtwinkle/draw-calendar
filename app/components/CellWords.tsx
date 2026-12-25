"use client";

import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { useIsPhone } from "../lib/device";
import { useTextSize } from "../lib/textSize";
import css from "./MonthView.module.css";

const px = (v: string) => parseFloat(v) || 0;
/** Lines kept for handwriting when a day has both (see InkThumb). */
const INK_LINES = 2;

/** Share the cell's lines among the entries: one each from the top, then more to those that need them. */
export function shareLines(need: number[], total: number): number[] {
  const got: number[] = need.map((_, i) => (i < total ? 1 : 0));
  let left = total - got.reduce((a, b) => a + b, 0);
  for (let gave = true; left > 0 && gave; ) {
    gave = false;
    for (let i = 0; i < need.length && left > 0; i++) {
      if (got[i] > 0 && got[i] < need[i]) {
        got[i]++;
        left--;
        gave = true;
      }
    }
  }
  return got;
}

/**
 * What's written on a day, in its month cell. On phones the lines wrap and fill the cell,
 * always cut between lines, never through one.
 */
export default function CellWords({ ink, children }: { ink: boolean; children: ReactNode }) {
  const ref = useRef<HTMLUListElement>(null);
  const phone = useIsPhone();
  const size = useTextSize();
  const fitRef = useRef<() => void>(() => {});

  // after every render: the entries, or what's above them in the cell, may have changed
  useLayoutEffect(() => {
    const fit = () => {
      const ul = ref.current;
      const cell = ul?.parentElement;
      if (!ul || !cell) return;
      const items = Array.from(ul.children) as HTMLElement[];
      for (const li of items) {
        li.style.height = "";
        li.style.display = "";
      }
      if (!phone || !items.length) return;
      const cs = getComputedStyle(cell);
      let room = cell.clientHeight - px(cs.paddingTop) - px(cs.paddingBottom);
      for (const el of Array.from(cell.children) as HTMLElement[]) {
        if (el === ul || el.hasAttribute("data-ink")) continue;
        const ecs = getComputedStyle(el);
        if (ecs.position === "absolute") continue;
        room -= el.offsetHeight + px(ecs.marginTop) + px(ecs.marginBottom);
      }
      const line = px(getComputedStyle(ul).lineHeight);
      if (room <= 0 || line <= 0) return;
      const gap = items[1] ? px(getComputedStyle(items[1]).marginTop) : 0;
      let total = Math.floor((room - gap * Math.min(items.length - 1, 3)) / line);
      if (ink) total -= Math.min(INK_LINES, Math.max(0, total - 1));
      const need = items.map((li) => Math.max(1, Math.round(li.offsetHeight / line)));
      const got = shareLines(need, Math.max(1, total));
      items.forEach((li, i) => {
        if (got[i]) li.style.height = `${got[i] * line}px`;
        else li.style.display = "none";
      });
    };
    fitRef.current = fit;
    fit();
  });

  useEffect(() => {
    const cell = ref.current?.parentElement;
    if (!cell || !phone) return;
    const ro = new ResizeObserver(() => fitRef.current());
    ro.observe(cell);
    return () => ro.disconnect();
  }, [phone, size]);

  return (
    <ul ref={ref} className={css.keywords}>
      {children}
    </ul>
  );
}
