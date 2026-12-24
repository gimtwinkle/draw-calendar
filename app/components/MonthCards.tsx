"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { WEEKDAYS } from "../lib/dates";
import { annEmoji, anniversariesOn, type Anniversary } from "../lib/anniversary";
import { holidayName } from "../lib/holidays";
import { styledRest } from "../lib/runs";
import { formatMinutes, parseTime, sortKeepingFixes } from "../lib/time";
import type { DayDoc } from "../lib/types";
import InkThumb from "./InkThumb";
import { textStyleClass } from "./textStyles";
import css from "./MonthCards.module.css";

/** Little ornaments for the empty cards, picked by date so they stay put. */
const ORNAMENTS = ["❄", "✦", "🎄", "❅", "🕯️", "✧", "🎁", "❆"];

/**
 * The month as day cards, two to a row (the "2열 목록" layout).
 * Unlike the grid, only this month's days, and each card grows with what's written.
 * `festive`: the 연말 theme's ribbons and ornaments.
 */
export default function MonthCards({
  month,
  days,
  docs,
  anns,
  today,
  festive = false,
}: {
  month: string;
  days: string[];
  docs: Record<string, DayDoc>;
  anns: Anniversary[];
  today: string;
  festive?: boolean;
}) {
  const list = useRef<HTMLDivElement>(null);
  const inMonth = days.filter((d) => d.slice(0, 7) === month);

  // Open on today's card when it's this month.
  useEffect(() => {
    const el = list.current?.querySelector<HTMLElement>("[data-today]");
    if (el) list.current!.scrollTop = el.offsetTop - list.current!.clientHeight / 3;
    else list.current?.scrollTo({ top: 0 });
  }, [month]);

  return (
    <div className={`${css.list} ${festive ? css.festive : ""}`} ref={list}>
      {inMonth.map((d) => {
        const doc = docs[d];
        const dow = new Date(`${d}T00:00:00`).getDay();
        const holiday = holidayName(d);
        const entries = sortKeepingFixes(doc?.entries ?? []);
        const ink = !!doc && doc.strokes.length > 0;
        const empty = entries.length === 0 && !ink;
        const dayNum = Number(d.slice(8));
        return (
          <Link
            key={d}
            href={`/day/${d}`}
            data-today={d === today ? "" : undefined}
            className={[
              css.card,
              d === today && css.today,
              d < today && css.past,
              (dow === 0 || holiday) && css.sun,
              dow === 6 && !holiday && css.sat,
              empty && css.empty,
            ]
              .filter(Boolean)
              .join(" ")}
          >
            <span className={css.top}>
              <span className={css.num}>{dayNum}</span>
              <span className={css.dow}>{WEEKDAYS[dow]}</span>
              {d === today && <span className={css.badge}>오늘</span>}
            </span>
            {(holiday || anniversariesOn(anns, d).length > 0) && (
              <span className={css.tags}>
                {holiday && <span className={css.holiday}>{holiday}</span>}
                {anniversariesOn(anns, d).map((a) => (
                  <span key={a.id} className={css.ann}>
                    {annEmoji(a.kind)} {a.title}
                  </span>
                ))}
              </span>
            )}
            {entries.length > 0 && (
              <ul className={css.lines}>
                {entries.map((e) => {
                  const t = parseTime(e.text);
                  return (
                    <li key={e.id} className={e.struck ? css.struck : undefined}>
                      {t && <span className={css.time}>{formatMinutes(t.minutes)}</span>}
                      <span className={css.text}>
                        {styledRest(e).map((r, i) => (
                          <span key={i} className={textStyleClass(r.styles)}>
                            {r.styles.includes("sticker") && r.sticker}
                            {r.text}
                          </span>
                        ))}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
            {ink && (
              <span className={css.ink}>
                <InkThumb strokes={doc!.strokes} />
              </span>
            )}
            {empty && festive && (
              <span className={css.ornament} aria-hidden>
                {ORNAMENTS[dayNum % ORNAMENTS.length]}
              </span>
            )}
          </Link>
        );
      })}
    </div>
  );
}
