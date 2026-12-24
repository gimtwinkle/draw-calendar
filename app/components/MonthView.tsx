"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useNavGestures } from "../lib/gestures";
import { WEEKDAYS, monthGrid, monthKey, parseMonth, todayKey } from "../lib/dates";
import { styledKeyword, styledRest } from "../lib/runs";
import { useIsPhone } from "../lib/device";
import TodayPanel from "./TodayPanel";
import { lunarLabel } from "../lib/lunar";
import { loadAnniversaries, loadDay, loadDays } from "../lib/store";
import { annEmoji, anniversariesOn, type Anniversary } from "../lib/anniversary";
import { holidayName } from "../lib/holidays";
import { setSetting, useSetting } from "../lib/settings";
import { useAccount } from "../lib/account";
import { watchCalendar } from "../lib/remote";
import AccountSheet from "./AccountSheet";
import { formatMinutes, parseTime, sortKeepingFixes } from "../lib/time";
import type { DayDoc } from "../lib/types";
import InkThumb from "./InkThumb";
import NameSetup from "./NameSetup";
import Tutorial from "./Tutorial";
import { startTutorial } from "../lib/tutorial";
import { textStyleClass } from "./textStyles";
import { useLayout, useTheme } from "../lib/theme";
import MonthCards from "./MonthCards";
import ThemeSheet from "./ThemeSheet";
import { DayDecor, Scene } from "./YearEndDecor";
import css from "./MonthView.module.css";

export default function MonthView() {
  const params = useSearchParams();
  const today = todayKey();
  const [y, mi] = parseMonth(params.get("m")) ?? [Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1];
  const cur = monthKey(y, mi);
  const days = monthGrid(y, mi);
  const [loaded, setLoaded] = useState<{
    month: string;
    docs: Record<string, DayDoc>;
  } | null>(null);
  const docs = loaded?.month === cur ? loaded.docs : {};
  const [anns, setAnns] = useState<Anniversary[]>([]);
  const isPhone = useIsPhone();
  // 음력 is off on phones unless switched on; small cells have no room for it.
  const showLunar = useSetting("showLunar", !isPhone);
  const acct = useAccount();
  const source =
    acct.status === "loading" ? "loading" : acct.status === "ready" && acct.calendarId ? acct.calendarId : "local";
  const [rev, setRev] = useState(0); // bumped when someone changes something
  const [accountOpen, setAccountOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [todayOpen, setTodayOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  // The month as the calendar grid, or as day cards two to a row; a design theme may dress it up.
  const cards = useLayout() === "list2";
  const festive = !!useTheme().festive;

  // Sideways or up and down: the month after / before (swipe up or left = next). Pinching in: out to the year.
  const router = useRouter();
  useNavGestures({
    onSwipe: (dir) => {
      const step = dir === "left" || dir === "up" ? 1 : -1;
      router.push(`/?m=${monthKey(y, mi + step)}`);
    },
    onPinchIn: () => router.push(`/year?y=${y}`),
  });

  useEffect(() => {
    if (source !== "loading") loadAnniversaries().then(setAnns);
  }, [source, rev]);

  // Shared schedule: refresh the month when anyone writes (a moment later, batched).
  useEffect(() => {
    if (source === "loading" || source === "local") return;
    let t = 0;
    const stop = watchCalendar(source, () => {
      window.clearTimeout(t);
      t = window.setTimeout(() => setRev((r) => r + 1), 600);
    });
    return () => {
      window.clearTimeout(t);
      stop();
    };
  }, [source]);

  // Phones: today's page, for the strip under the month.
  const [todayDoc, setTodayDoc] = useState<{ day: string; doc: DayDoc } | null>(null);
  useEffect(() => {
    if (!isPhone || source === "loading") return;
    let alive = true;
    loadDay(today).then((doc) => alive && setTodayDoc({ day: today, doc }));
    return () => {
      alive = false;
    };
  }, [isPhone, source, rev, today]);

  useEffect(() => {
    if (source === "loading") return;
    let alive = true;
    const [yy, mm] = parseMonth(cur)!;
    loadDays(monthGrid(yy, mm)).then((d) => alive && setLoaded({ month: cur, docs: d }));
    return () => {
      alive = false;
    };
  }, [cur, source, rev]);

  return (
    <main className={`${css.wrap} ${festive ? css.xmas : ""}`}>
      {festive && <Scene />}
      <header className={css.header}>
        <Link className={`${css.nav} ${css.wideOnly}`} href={`/?m=${monthKey(y, mi - 1)}`} aria-label="이전 달">
          ‹
        </Link>
        {/* Year and month are pickers (the phone's own wheel); the year one can also open the whole year. */}
        <h1 className={css.title}>
          <label className={css.pick}>
            <span className={css.year}>{y}년</span>
            <span className={css.caret} aria-hidden>
              ▾
            </span>
            <select
              aria-label="연도 고르기"
              value={y}
              onChange={(e) =>
                e.target.value === "all"
                  ? router.push(`/year?y=${y}`)
                  : router.push(`/?m=${monthKey(Number(e.target.value), mi)}`)
              }
            >
              {Array.from({ length: 21 }, (_, i) => y - 10 + i).map((yy) => (
                <option key={yy} value={yy}>
                  {yy}년
                </option>
              ))}
              <option value="all">한 해 달력 보기</option>
            </select>
          </label>
          <label className={css.pick}>
            <b>{mi + 1}월</b>
            <span className={css.caret} aria-hidden>
              ▾
            </span>
            <select
              aria-label="월 고르기"
              value={mi}
              onChange={(e) => router.push(`/?m=${monthKey(y, Number(e.target.value))}`)}
            >
              {Array.from({ length: 12 }, (_, i) => (
                <option key={i} value={i}>
                  {i + 1}월
                </option>
              ))}
            </select>
          </label>
        </h1>
        <Link className={`${css.nav} ${css.wideOnly}`} href={`/?m=${monthKey(y, mi + 1)}`} aria-label="다음 달">
          ›
        </Link>
        {cur !== today.slice(0, 7) && (
          <Link className={css.today} href="/">
            오늘
          </Link>
        )}
        {cards && <span className={`${css.spacer} ${css.wideOnly}`} aria-hidden />}
        {!cards && (
          <label className={`${css.switch} ${css.wideOnly}`} title="음력 날짜 표시">
            <span>음력</span>
            <input
              type="checkbox"
              role="switch"
              checked={showLunar}
              onChange={(e) => setSetting("showLunar", e.target.checked)}
            />
            <span className={css.track} aria-hidden />
          </label>
        )}
        <button
          type="button"
          className={`${css.account} ${acct.status === "ready" ? css.accountOn : ""}`}
          onClick={() => setAccountOpen(true)}
          data-tut="share"
          aria-label="계정과 공유"
          title="계정과 공유"
        >
          {acct.status === "ready"
            ? `👥 ${acct.calendars.find((c) => c.id === acct.calendarId)?.members.length ?? 1}`
            : "공유"}
        </button>
        <button
          type="button"
          className={`${css.help} ${css.wideOnly}`}
          onClick={() => setThemeOpen(true)}
          aria-label="테마"
          title="테마"
        >
          🎨
        </button>
        <button
          type="button"
          className={`${css.help} ${css.wideOnly}`}
          onClick={startTutorial}
          aria-label="사용법 보기"
          title="사용법"
        >
          ?
        </button>
        {/* phones: 음력 and 사용법 tucked into one menu */}
        <button
          type="button"
          className={`${css.help} ${css.phoneOnly}`}
          onClick={() => setMenuOpen((o) => !o)}
          aria-label="더 보기"
          aria-expanded={menuOpen}
        >
          ⋯
        </button>
        {menuOpen && (
          <div className={css.menuCatch} onClick={() => setMenuOpen(false)} data-nogesture>
            <div className={css.menu} onClick={(e) => e.stopPropagation()}>
              {!cards && (
                <label className={css.switch}>
                  <span>음력 날짜</span>
                  <input
                    type="checkbox"
                    role="switch"
                    checked={showLunar}
                    onChange={(e) => setSetting("showLunar", e.target.checked)}
                  />
                  <span className={css.track} aria-hidden />
                </label>
              )}
              <button
                type="button"
                className={css.menuItem}
                onClick={() => {
                  setMenuOpen(false);
                  setThemeOpen(true);
                }}
              >
                테마
              </button>
              <button
                type="button"
                className={css.menuItem}
                onClick={() => {
                  setMenuOpen(false);
                  startTutorial();
                }}
              >
                사용법 보기
              </button>
            </div>
          </div>
        )}
      </header>

      {cards ? (
        <MonthCards month={cur} days={days} docs={docs} anns={anns} today={today} festive={festive} />
      ) : (
        <>
          <div className={css.weekdays}>
            {WEEKDAYS.map((w, i) => (
              <div key={w} className={i === 0 ? css.sun : i === 6 ? css.sat : ""}>
                {w}
              </div>
            ))}
          </div>

          <div className={css.grid}>
            {days.map((d, i) => {
              const doc = docs[d];
              const outside = d.slice(0, 7) !== cur;
              const dow = i % 7;
              return (
                <Link
                  key={d}
                  href={`/day/${d}`}
                  data-today={d === today ? "" : undefined}
                  className={[
                    css.cell,
                    outside && css.outside,
                    d === today && css.isToday,
                    (dow === 0 || holidayName(d)) && css.sun,
                    holidayName(d) && !outside && css.holidayCell,
                    festive && d.endsWith("-12-25") && css.christmas,
                    dow === 6 && !holidayName(d) && css.sat,
                  ]
                    .filter(Boolean)
                    .join(" ")}
                >
                  <span className={css.numRow}>
                    <span className={css.num}>{Number(d.slice(8))}</span>
                    {showLunar && (
                      <span className={css.lunar} title="음력">
                        {lunarLabel(d)}
                      </span>
                    )}
                  </span>
                  {holidayName(d) && <span className={css.holiday}>{holidayName(d)}</span>}
                  {anniversariesOn(anns, d).map((a, i) => (
                    <span key={a.id} className={css.ann}>
                      {i === 0 && (
                        <span className={css.annBg} aria-hidden>
                          {annEmoji(a.kind)}
                        </span>
                      )}
                      {a.title}
                    </span>
                  ))}
                  <ul className={css.keywords}>
                    {sortKeepingFixes(doc?.entries ?? []).map((e) => {
                      const t = parseTime(e.text);
                      const k = styledKeyword(e);
                      return (
                        <li key={e.id} className={e.struck ? css.struck : undefined}>
                          {/* wide screens: time + a two-word keyword */}
                          <span className={css.wideOnly}>
                            {k.sticker}
                            {t && <span className={css.time}>{formatMinutes(t.minutes)}</span>}
                            {k.words.map((w, i) => (
                              <span key={i}>
                                {i > 0 && " "}
                                <span className={textStyleClass(w.styles)}>{w.text}</span>
                              </span>
                            ))}
                          </span>
                          {/* phones: the line without its time, as much as fits */}
                          <span className={css.phoneOnly}>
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
                  {doc && doc.strokes.length > 0 && <InkThumb strokes={doc.strokes} />}
                  {festive && !outside && <DayDecor date={d} />}
                </Link>
              );
            })}
          </div>
        </>
      )}
      {isPhone && (
        <TodayPanel
          date={today}
          doc={todayDoc?.day === today ? todayDoc.doc : undefined}
          open={todayOpen}
          onOpenChange={setTodayOpen}
          festive={festive}
        />
      )}
      <Tutorial page="month" overSheet={accountOpen || todayOpen || themeOpen} />
      <NameSetup />
      {accountOpen && <AccountSheet onClose={() => setAccountOpen(false)} />}
      {themeOpen && <ThemeSheet onClose={() => setThemeOpen(false)} />}
    </main>
  );
}
