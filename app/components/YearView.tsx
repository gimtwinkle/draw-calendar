"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useAccount } from "../lib/account";
import { monthGrid, monthKey, monthName, todayKey, weekdays, yearMonth } from "../lib/dates";
import { useNavGestures } from "../lib/gestures";
import { holidayName } from "../lib/holidays";
import { loadDays } from "../lib/store";
import { useTheme } from "../lib/theme";
import { Scene, TabFriend } from "./ForestDecor";
import { L } from "../lib/lang";
import css from "./YearView.module.css";

const MONTHS = Array.from({ length: 12 }, (_, i) => i);

/** The whole year as twelve small months; a dot marks days with something written. */
export default function YearView() {
  const params = useSearchParams();
  const router = useRouter();
  const today = todayKey();
  const friend = useTheme().friend;
  const fromUrl = Number(params.get("y"));
  const y = Number.isInteger(fromUrl) && fromUrl >= 1900 && fromUrl <= 2200 ? fromUrl : Number(today.slice(0, 4));

  const acct = useAccount();
  const source =
    acct.status === "loading" ? "loading" : acct.status === "ready" && acct.calendarId ? acct.calendarId : "local";
  const [written, setWritten] = useState<{ year: number; days: Set<string> } | null>(null);
  const filled = written?.year === y ? written.days : new Set<string>();

  useEffect(() => {
    if (source === "loading") return;
    let alive = true;
    // One month at a time: the server hands out at most two months of days per request.
    Promise.all(
      MONTHS.map((mi) => {
        const last = new Date(y, mi + 1, 0).getDate();
        const keys = Array.from({ length: last }, (_, d) => `${monthKey(y, mi)}-${String(d + 1).padStart(2, "0")}`);
        return loadDays(keys);
      }),
    )
      .then((parts) => {
        const days = new Set<string>();
        for (const part of parts)
          for (const [d, doc] of Object.entries(part)) if (doc.entries.length || doc.strokes.length) days.add(d);
        if (alive) setWritten({ year: y, days });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [y, source]);

  // Sideways: the year before / after.
  useNavGestures({
    onSwipe: (dir) => {
      if (dir === "left") router.push(`/year?y=${y + 1}`);
      else if (dir === "right") router.push(`/year?y=${y - 1}`);
    },
  });

  const thisMonth = today.slice(0, 7);

  return (
    <main className={css.wrap} data-patterned>
      {friend && <Scene friend={friend} />}
      <header className={css.header}>
        <Link className={css.nav} href={`/year?y=${y - 1}`} aria-label={L("이전 해", "Previous year")}>
          ‹
        </Link>
        <h1 className={css.title}>
          <b>{L(`${y}년`, `${y}`)}</b>
        </h1>
        <Link className={css.nav} href={`/year?y=${y + 1}`} aria-label={L("다음 해", "Next year")}>
          ›
        </Link>
        {y !== Number(today.slice(0, 4)) && (
          <Link className={css.today} href="/year">
            {L("올해", "This year")}
          </Link>
        )}
        {friend && <TabFriend friend={friend} />}
      </header>

      <div className={css.months}>
        {MONTHS.map((mi) => {
          const key = monthKey(y, mi);
          return (
            <Link
              key={key}
              href={`/?m=${key}`}
              className={`${css.month} ${key === thisMonth ? css.current : ""}`}
              aria-label={yearMonth(y, mi)}
            >
              <h2 className={css.monthName}>{monthName(mi)}</h2>
              <div className={css.grid}>
                {weekdays().map((w, i) => (
                  <span key={w} className={`${css.wd} ${i === 0 ? css.sun : i === 6 ? css.sat : ""}`}>
                    {L(w, w[0])}
                  </span>
                ))}
                {monthGrid(y, mi).map((d, i) => {
                  if (d.slice(0, 7) !== key) return <span key={d} />;
                  const dow = i % 7;
                  const red = dow === 0 || !!holidayName(d);
                  return (
                    <span
                      key={d}
                      className={[
                        css.day,
                        red && css.sun,
                        dow === 6 && !red && css.sat,
                        d === today && css.isToday,
                        filled.has(d) && css.filled,
                      ]
                        .filter(Boolean)
                        .join(" ")}
                    >
                      {Number(d.slice(8))}
                    </span>
                  );
                })}
              </div>
            </Link>
          );
        })}
      </div>
    </main>
  );
}
