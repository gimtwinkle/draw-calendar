"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { dayTitle } from "../lib/dates";
import { styledRest } from "../lib/runs";
import { formatMinutes, parseTime, sortKeepingFixes } from "../lib/time";
import type { DayDoc, Entry } from "../lib/types";
import InkThumb from "./InkThumb";
import { PanelDecor } from "./YearEndDecor";
import { tutorialEvent } from "../lib/tutorial";
import { textStyleClass } from "./textStyles";
import picker from "./StylePicker.module.css";
import css from "./TodayPanel.module.css";

function Line({ e }: { e: Entry }) {
  const t = parseTime(e.text);
  return (
    <li className={e.struck ? css.struck : undefined}>
      <span className={css.time}>{t ? formatMinutes(t.minutes) : ""}</span>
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
}

/**
 * Phones: today's schedule peeks out under the month.
 * Tapping it slides the whole day up as a bottom sheet.
 */
export default function TodayPanel({
  date,
  doc,
  open,
  onOpenChange: setOpen,
  festive = false,
}: {
  date: string;
  doc: DayDoc | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 연말 theme: dressed with a lantern and snow */
  festive?: boolean;
}) {
  const entries = sortKeepingFixes(doc?.entries ?? []);
  const hasInk = !!doc && doc.strokes.length > 0;
  const empty = entries.length === 0 && !hasInk;

  // The tutorial waits for the sheet to open, then to close.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (open) tutorialEvent("today-sheet");
    else if (wasOpen.current) tutorialEvent("today-sheet-close");
    wasOpen.current = open;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  return (
    <>
      <button
        type="button"
        className={`${css.peek} ${festive ? css.xmas : ""}`}
        onClick={() => setOpen(true)}
        aria-label="오늘 일정 크게 보기"
        data-tut="today"
      >
        <span className={css.grip} aria-hidden />
        <span className={css.head}>
          <b>오늘</b> {dayTitle(date)}
          {entries.length > 0 && <span className={css.count}>{entries.length}</span>}
        </span>
        {empty ? (
          <span className={css.none}>오늘 일정이 없어요</span>
        ) : (
          <ul className={css.list}>
            {entries.map((e) => (
              <Line key={e.id} e={e} />
            ))}
            {entries.length === 0 && hasInk && <li className={css.inkNote}>✍️ 손글씨 메모</li>}
          </ul>
        )}
        {festive && <PanelDecor />}
      </button>

      {open && (
        <div className={picker.backdrop} onClick={() => setOpen(false)} data-nogesture>
          <div
            className={`${picker.sheet} ${css.sheet}`}
            role="dialog"
            aria-modal="true"
            aria-label="오늘 일정"
            onClick={(e) => e.stopPropagation()}
          >
            <span className={css.grip} aria-hidden />
            <h2 className={css.sheetTitle}>
              <b>오늘</b> {dayTitle(date)}
            </h2>
            {empty ? (
              <p className={css.none}>오늘 일정이 없어요</p>
            ) : (
              <ul className={`${css.list} ${css.full}`}>
                {entries.map((e) => (
                  <Line key={e.id} e={e} />
                ))}
              </ul>
            )}
            {hasInk && (
              <div className={css.ink}>
                <InkThumb strokes={doc!.strokes} />
              </div>
            )}
            <Link className={css.open} href={`/day/${date}`}>
              {empty ? "오늘 일정 쓰기" : "오늘 페이지 열기"}
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
