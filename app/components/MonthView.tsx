"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useNavGestures } from "../lib/gestures";
import { WEEKDAYS, addDays, fromKey, monthGrid, monthKey, parseMonth, todayKey, weekStart } from "../lib/dates";
import { styledKeyword, styledRest } from "../lib/runs";
import { useIsPhone } from "../lib/device";
import TodayPanel from "./TodayPanel";
import { lunarLabel } from "../lib/lunar";
import { loadAnniversaries, loadDay, loadDays, loadPeriods, savePeriods } from "../lib/store";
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
import { setLayout, useLayout, useTheme } from "../lib/theme";
import WeekList from "./WeekList";
import SnapPager from "./SnapPager";
import PeriodSheet from "./PeriodSheet";
import { periodBg, weekSegments, type Period } from "../lib/period";
import { useRangeDrag } from "../lib/rangeDrag";
import ThemeSheet from "./ThemeSheet";
import { DayDecor, Scene } from "./YearEndDecor";
import css from "./MonthView.module.css";

export default function MonthView() {
  const params = useSearchParams();
  const today = todayKey();
  const layout = useLayout();
  // 주: ?w= picks the week (any day in it). Without ?m=, the month shown is the one its Saturday falls in.
  const wParam = params.get("w");
  const wAt = wParam && fromKey(wParam) ? weekStart(wParam) : null;
  const monthOf = (k: string): [number, number] => [Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1];
  const [y, mi] = parseMonth(params.get("m")) ?? monthOf(wAt ? addDays(wAt, 6) : today);
  const cur = monthKey(y, mi);
  // Without ?w=: this week in today's month, else the month's first week.
  const week = wAt ?? (cur === today.slice(0, 7) ? weekStart(today) : weekStart(`${cur}-01`));
  const weekly = layout === "week";
  const thisWeek = week === weekStart(today);
  // the calendar icon: already on this week (this month)? then it opens today's page
  const here = weekly ? thisWeek : cur === today.slice(0, 7);
  // Every day loaded so far (this month, the ones above and below, the weeks around), for this schedule.
  const [cache, setCache] = useState<{ source: string; docs: Record<string, DayDoc> }>({ source: "", docs: {} });
  const [anns, setAnns] = useState<Anniversary[]>([]);
  const isPhone = useIsPhone();
  // 음력 is off on phones unless switched on; small cells have no room for it.
  const showLunar = useSetting("showLunar", !isPhone);
  const acct = useAccount();
  const source =
    acct.status === "loading" ? "loading" : acct.status === "ready" && acct.calendarId ? acct.calendarId : "local";
  const [rev, setRev] = useState(0); // bumped when someone changes something
  const docs = cache.source === source ? cache.docs : {};
  const [accountOpen, setAccountOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [todayOpen, setTodayOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const festive = !!useTheme().festive;

  // Period schedules: drag across days to make one; tap its bar to change it.
  const [periods, setPeriods] = useState<Period[]>([]);
  const [periodSheet, setPeriodSheet] = useState<{ start: string; end: string; period?: Period } | null>(null);
  const drag = useRangeDrag((start, end) => setPeriodSheet({ start, end }));
  const picked = drag.range && {
    from: drag.range.a < drag.range.b ? drag.range.a : drag.range.b,
    to: drag.range.a < drag.range.b ? drag.range.b : drag.range.a,
  };
  const keepPeriods = (list: Period[]) => {
    setPeriods(list);
    setPeriodSheet(null);
    void savePeriods(list);
  };

  // Sideways or up and down: the month (주: the week) after / before (swipe up or left = next). Pinching in: out to the year.
  const router = useRouter();
  const go = (step: number) => router.push(weekly ? `/?w=${addDays(week, 7 * step)}` : `/?m=${monthKey(y, mi + step)}`);
  useNavGestures({
    onSwipe: (dir) => !drag.busy() && go(dir === "left" || dir === "up" ? 1 : -1),
    onPinchIn: () => router.push(`/year?y=${y}`),
  });

  // The pages on screen and the ones above and below: 주, last week's page to next week's
  // (Saturday before last to the Sunday after next); 월, last month's grid to next month's.
  useEffect(() => {
    if (source === "loading") return;
    let alive = true;
    const [yy, mm] = parseMonth(cur)!;
    const dates = weekly
      ? Array.from({ length: 23 }, (_, i) => addDays(week, i - 8))
      : [...new Set([-1, 0, 1].flatMap((n) => monthGrid(yy, mm + n)))];
    loadDays(dates).then((d) => {
      if (alive) setCache((c) => ({ source, docs: c.source === source ? { ...c.docs, ...d } : d }));
    });
    return () => {
      alive = false;
    };
  }, [weekly, week, cur, source, rev]);

  useEffect(() => {
    if (source !== "loading") loadAnniversaries().then(setAnns);
  }, [source, rev]);

  useEffect(() => {
    if (source !== "loading") loadPeriods().then(setPeriods);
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

  // The tour walks through the month grid.
  const tutorial = () => {
    setLayout("grid");
    startTutorial();
  };

  return (
    <main className={`${css.wrap} ${festive ? css.xmas : ""}`}>
      {festive && <Scene />}
      <header className={css.header}>
        <Link
          className={`${css.nav} ${css.wideOnly}`}
          href={weekly ? `/?w=${addDays(week, -7)}` : `/?m=${monthKey(y, mi - 1)}`}
          aria-label={weekly ? "지난주" : "이전 달"}
        >
          ‹
        </Link>
        <Link className={`${css.back} ${css.phoneOnly}`} href={`/year?y=${y}`} aria-label="한 해 보기">
          ‹
        </Link>
        {/* Year and month are pickers (the phone's own wheel); the year one can also open the whole year. */}
        <h1 className={css.title}>
          <label className={css.pick}>
            <span className={css.year}>{y}년</span>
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
        <Link
          className={`${css.nav} ${css.wideOnly}`}
          href={weekly ? `/?w=${addDays(week, 7)}` : `/?m=${monthKey(y, mi + 1)}`}
          aria-label={weekly ? "다음 주" : "다음 달"}
        >
          ›
        </Link>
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
        {/* back to this month (주: this week), or when already there, today's page */}
        <Link
          className={css.iconBtn}
          href={here ? `/day/${today}` : "/"}
          aria-label={here ? "오늘 쓰기" : weekly ? "이번 주로" : "이번 달로"}
          title={here ? "오늘 쓰기" : weekly ? "이번 주로" : "이번 달로"}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            aria-hidden
          >
            <rect x="3.5" y="5" width="17" height="15.5" rx="3.5" />
            <path d="M3.5 10h17M8 3v4M16 3v4" />
            <circle cx="12" cy="15" r="1.3" fill="currentColor" stroke="none" />
          </svg>
        </Link>
        <button
          type="button"
          className={`${css.iconBtn} ${css.share} ${acct.status === "ready" ? css.shareOn : ""}`}
          onClick={() => setAccountOpen(true)}
          data-tut="share"
          aria-label="계정과 공유"
          title="계정과 공유"
        >
          {/* two people: share the schedule; signed in, how many write in it */}
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            aria-hidden
          >
            <circle cx="9" cy="8" r="3.2" />
            <path d="M3 19.5c.6-3.3 3-5.2 6-5.2s5.4 1.9 6 5.2" />
            <path d="M15.5 5.2a3 3 0 0 1 0 5.6M18 14.8c1.6.7 2.6 2.4 3 4.7" />
          </svg>
          {acct.status === "ready" && (
            <span className={css.shareCount}>
              {acct.calendars.find((c) => c.id === acct.calendarId)?.members.length ?? 1}
            </span>
          )}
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
          onClick={tutorial}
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
                  tutorial();
                }}
              >
                사용법 보기
              </button>
            </div>
          </div>
        )}
      </header>

      {/* 월 · 주: the month grid, or one week at a time */}
      {!festive && (
        <nav className={css.tabs} aria-label="보기">
          {(
            [
              ["grid", "월"],
              ["week", "주"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`${css.tab} ${layout === id ? css.tabOn : ""}`}
              aria-pressed={layout === id}
              onClick={() => setLayout(id)}
            >
              {label}
            </button>
          ))}
        </nav>
      )}

      {weekly ? (
        <WeekList
          start={week}
          docs={docs}
          anns={anns}
          periods={periods}
          today={today}
          // scrolled a page up or down: that week becomes the one in the address
          onWeek={(w) => router.replace(`/?w=${w}`, { scroll: false })}
        />
      ) : (
        <>
          <div className={css.weekdays}>
            {WEEKDAYS.map((w, i) => (
              <div key={w} className={i === 0 ? css.sun : i === 6 ? css.sat : ""}>
                {w}
              </div>
            ))}
          </div>

          {/* drag up for next month, down for last month; letting go snaps to a whole month */}
          <SnapPager
            at={cur}
            onMove={(step) => router.replace(`/?m=${monthKey(y, mi + step)}`, { scroll: false })}
            page={(n) => {
              const month = monthKey(y, mi + n);
              const [py, pm] = parseMonth(month)!;
              const grid = monthGrid(py, pm);
              // each week row: its period bars, and how many lanes the days keep free for them
              const rows = Array.from({ length: 6 }, (_, r) => weekSegments(periods, grid.slice(r * 7, r * 7 + 7)));
              return (
                <div className={css.grid} {...(n === 0 ? drag.handlers : {})}>
                  {grid.map((d, i) => {
                    const doc = docs[d];
                    const outside = d.slice(0, 7) !== month;
                    const dow = i % 7;
                    const lanes = rows[Math.floor(i / 7)].lanes;
                    return (
                      <Link
                        key={d}
                        href={`/day/${d}`}
                        data-date={d}
                        data-today={d === today && n === 0 ? "" : undefined}
                        // placed by hand: the bars share the grid's cells
                        style={{ gridRow: Math.floor(i / 7) + 1, gridColumn: dow + 1 }}
                        className={[
                          css.cell,
                          n === 0 && picked && picked.from <= d && d <= picked.to && css.picked,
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
                        {lanes > 0 && (
                          <span
                            className={css.barSpace}
                            style={{ "--lanes": lanes } as React.CSSProperties}
                            aria-hidden
                          />
                        )}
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
                  {rows.flatMap(({ segments }, r) =>
                    segments.map((g) => (
                      <button
                        key={`${g.period.id}-${r}`}
                        type="button"
                        className={[css.bar, g.fromBefore && css.barFromBefore, g.goesOn && css.barGoesOn]
                          .filter(Boolean)
                          .join(" ")}
                        style={
                          {
                            gridRow: r + 1,
                            gridColumn: `${g.from + 1} / ${g.to + 2}`,
                            "--lane": g.lane,
                            background: periodBg(g.period.color),
                          } as React.CSSProperties
                        }
                        onClick={() => setPeriodSheet({ start: g.period.start, end: g.period.end, period: g.period })}
                        tabIndex={n === 0 ? undefined : -1}
                      >
                        {/* the title where the bar starts, and again at the start of each row it carries on into */}
                        {g.period.title}
                      </button>
                    )),
                  )}
                </div>
              );
            }}
          />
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
      <Tutorial page="month" overSheet={accountOpen || todayOpen || themeOpen || !!periodSheet} />
      <NameSetup />
      {accountOpen && <AccountSheet onClose={() => setAccountOpen(false)} />}
      {themeOpen && <ThemeSheet onClose={() => setThemeOpen(false)} />}
      {periodSheet && (
        <PeriodSheet
          start={periodSheet.start}
          end={periodSheet.end}
          period={periodSheet.period}
          onSave={(p) => keepPeriods([...periods.filter((x) => x.id !== p.id), p])}
          onRemove={(id) => keepPeriods(periods.filter((x) => x.id !== id))}
          onClose={() => setPeriodSheet(null)}
        />
      )}
    </main>
  );
}
