"use client";

import Link from "next/link";
import { addDays, weekdays } from "../lib/dates";
import { annEmoji, anniversariesOn, type Anniversary } from "../lib/anniversary";
import { holidayName } from "../lib/holidays";
import { styledRest } from "../lib/runs";
import { formatMinutes, parseTime, sortKeepingFixes } from "../lib/time";
import type { DayDoc } from "../lib/types";
import { periodBg, periodsOn, type Period } from "../lib/period";
import { shiftsOn, type ShiftBook } from "../lib/shift";
import ShiftMarks from "./ShiftMarks";
import InkThumb from "./InkThumb";
import { textStyleClass } from "./textStyles";
import type { Friend } from "./Characters";
import { DayArt } from "./ForestDecor";
import SnapPager from "./SnapPager";
import { L } from "../lib/lang";
import css from "./WeekList.module.css";

/** 주: weeks stacked up and down; drag to the next one and let go, it snaps into place. */
export default function WeekList({
  start,
  docs,
  anns,
  periods,
  shifts,
  today,
  flash,
  who,
  friend,
  onWeek,
}: {
  /** a design theme's character, drawn on the days */
  friend?: Friend;
  start: string;
  docs: Record<string, DayDoc>;
  anns: Anniversary[];
  periods: Period[];
  shifts: ShiftBook;
  today: string;
  /** today's number blinks */
  flash: boolean;
  /** only this member's shift marks (null: everyone's) */
  who: string | null;
  onWeek: (start: string) => void;
}) {
  return (
    <SnapPager
      at={start}
      onMove={(step) => onWeek(addDays(start, 7 * step))}
      page={(n) => (
        <WeekPage
          key={addDays(start, 7 * n)}
          start={addDays(start, 7 * n)}
          docs={docs}
          anns={anns}
          periods={periods}
          shifts={shifts}
          today={today}
          flash={flash}
          who={who}
          friend={friend}
        />
      )}
    />
  );
}

/**
 * One week in a 3×3 grid filling the screen: 토 일 월 화 수 목 금 토 일,
 * the week (Sunday to Saturday) with the weekend before and after it.
 */
function WeekPage({
  start,
  docs,
  anns,
  periods,
  shifts,
  today,
  flash,
  who,
  friend,
}: {
  friend?: Friend;
  start: string;
  docs: Record<string, DayDoc>;
  anns: Anniversary[];
  periods: Period[];
  shifts: ShiftBook;
  today: string;
  flash: boolean;
  who: string | null;
}) {
  const days = Array.from({ length: 9 }, (_, i) => addDays(start, i - 1));

  return (
    <div className={css.page}>
      {days.map((d, i) => {
        const dow = (i + 6) % 7;
        const outside = i === 0 || i === 8; // the weekend before and after
        const doc = docs[d];
        const holiday = holidayName(d);
        const dayAnns = anniversariesOn(anns, d);
        const dayPeriods = periodsOn(periods, d);
        const marks = shiftsOn(shifts, d, who);
        const entries = sortKeepingFixes(doc?.entries ?? []);
        const ink = !!doc && doc.strokes.length > 0;
        return (
          <Link
            key={d}
            href={`/day/${d}`}
            data-today={d === today ? "" : undefined}
            className={[
              css.cell,
              outside && css.outside,
              d === today && css.today,
              d === today && flash && css.flash,
              holiday && css.holidayCell,
              (dow === 0 || holiday) && css.sun,
              dow === 6 && !holiday && css.sat,
            ]
              .filter(Boolean)
              .join(" ")}
          >
            {friend && <DayArt friend={friend} date={d} plain={outside || entries.length > 0 || ink} />}
            <span className={css.top}>
              <span className={css.num}>{Number(d.slice(8))}</span>
              <span className={css.dow}>{weekdays()[dow]}</span>
              <ShiftMarks marks={marks} everyone={!who} className={css.shifts} each={css.shift} />
            </span>
            {(holiday || dayAnns.length > 0 || dayPeriods.length > 0) && (
              <span className={css.tags}>
                {holiday && <span className={css.holiday}>{holiday}</span>}
                {dayPeriods.map((p) => (
                  <span key={p.id} className={css.period} style={{ background: periodBg(p.color) }}>
                    {p.title}
                  </span>
                ))}
                {dayAnns.map((a) => (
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
                      {styledRest(e).map((r, i) => (
                        <span key={i} className={textStyleClass(r.styles)}>
                          {r.styles.includes("sticker") && r.sticker}
                          {r.text}
                        </span>
                      ))}
                    </li>
                  );
                })}
              </ul>
            )}
            {ink && entries.length === 0 && (
              <span className={css.ink}>
                <InkThumb strokes={doc!.strokes} />
              </span>
            )}
            {ink && entries.length > 0 && <span className={css.inkLabel}>{L("✎ 손글씨", "✎ Handwriting")}</span>}
          </Link>
        );
      })}
    </div>
  );
}
