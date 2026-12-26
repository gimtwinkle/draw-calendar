"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { strokePath } from "../lib/ink";
import { packInk } from "../lib/inkLayout";
import type { Stroke } from "../lib/types";
import css from "./MonthView.module.css";
import PencilGrain, { PENCIL_FILTER } from "./PencilGrain";
import { L } from "../lib/lang";

/** Smallest a line of handwriting may get, in keyword-text sizes; below this it's clipped instead. */
const MIN_LINE_EM = 1;
/** Less room than this (in keyword lines) after the typed text → just say there's handwriting. */
const MIN_ROOM_EM = 1.6;

type Fit = { label: true } | { label: false; w: number; h: number; cutRight: boolean; cutBottom: boolean };

const px = (v: string) => parseFloat(v) || 0;

/**
 * The day's handwriting in a month cell. It's packed tight, then scaled to fill
 * whatever room the typed keywords leave. When the text already fills the cell,
 * only a "손글씨 있음" label is shown.
 */
export default function InkThumb({ strokes }: { strokes: Stroke[] }) {
  const packed = useMemo(() => packInk(strokes), [strokes]);
  const paths = useMemo(
    () => packed?.items.map(({ s, dx, dy }) => ({ s, dx, dy, d: s.sticker ? "" : strokePath(s.points, s) })) ?? [],
    [packed],
  );
  const boxRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<Fit | null>(null);

  useEffect(() => {
    const box = boxRef.current;
    const cell = box?.parentElement;
    if (!box || !cell || !packed) return;
    const measure = () => {
      const cs = getComputedStyle(cell);
      const innerW = cell.clientWidth - px(cs.paddingLeft) - px(cs.paddingRight);
      const innerH = cell.clientHeight - px(cs.paddingTop) - px(cs.paddingBottom);
      let used = 0;
      for (const el of Array.from(cell.children) as HTMLElement[]) {
        if (el === box) continue;
        const ecs = getComputedStyle(el);
        // the keyword list's natural height, even while it's squeezed
        used += Math.max(el.offsetHeight, el.scrollHeight) + px(ecs.marginTop) + px(ecs.marginBottom);
      }
      const font = px(getComputedStyle(box).fontSize);
      const roomH = innerH - used - px(getComputedStyle(box).marginTop);
      let next: Fit;
      if (roomH < font * MIN_ROOM_EM || innerW <= 0) {
        next = { label: true };
      } else {
        const minK = (font * MIN_LINE_EM) / packed.letter;
        const k = Math.max(minK, Math.min(innerW / packed.width, roomH / packed.height));
        const w = packed.width * k;
        const h = packed.height * k;
        next = { label: false, w, h, cutRight: w > innerW + 0.5, cutBottom: h > roomH + 0.5 };
      }
      setFit((f) => (JSON.stringify(f) === JSON.stringify(next) ? f : next));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(cell);
    for (const el of Array.from(cell.children)) if (el !== box) ro.observe(el);
    return () => ro.disconnect();
  }, [packed]);

  if (!packed) return null;

  if (fit?.label) {
    return (
      <div ref={boxRef} className={css.inkLabel} data-ink>
        {L("✎ 손글씨 있음", "✎ Handwriting")}
      </div>
    );
  }

  const draw = (hl: boolean) =>
    paths
      .filter((p) => !!p.s.highlighter === hl)
      .map(({ s, dx, dy, d }) =>
        s.sticker ? (
          <text
            key={s.id}
            x={s.points[0][0] + dx}
            y={s.points[0][1] + dy}
            fontSize={s.size}
            textAnchor="middle"
            dominantBaseline="central"
          >
            {s.sticker}
          </text>
        ) : (
          <path
            key={s.id}
            d={d}
            fill={s.color}
            transform={`translate(${dx} ${dy})`}
            opacity={s.pencil ? 0.75 : undefined}
            filter={s.pencil ? PENCIL_FILTER : undefined}
          />
        ),
      );

  return (
    <div
      ref={boxRef}
      data-ink
      className={`${css.inkThumb} ${fit?.cutRight ? css.cutRight : ""} ${fit?.cutBottom ? css.cutBottom : ""}`}
      aria-label={L("손글씨", "Handwriting")}
    >
      {fit && (
        <svg viewBox={`0 0 ${packed.width} ${packed.height}`} style={{ width: fit.w, height: fit.h }} aria-hidden>
          <PencilGrain />
          <g style={{ mixBlendMode: "multiply" }}>{draw(true)}</g>
          {draw(false)}
        </svg>
      )}
    </div>
  );
}
