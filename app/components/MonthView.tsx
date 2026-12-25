"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useNavGestures } from "../lib/gestures";
import { WEEKDAYS, addDays, fromKey, monthGrid, monthKey, parseMonth, todayKey, weekStart } from "../lib/dates";
import { styledKeyword, styledRest } from "../lib/runs";
import { useIsPhone } from "../lib/device";
import { lunarLabel } from "../lib/lunar";
import { loadAnniversaries, loadDays, loadPeriods, loadShifts, savePeriods, saveShifts } from "../lib/store";
import { SHIFTS, shiftOf, type ShiftKind, type Shifts } from "../lib/shift";
import { annEmoji, anniversariesOn, type Anniversary } from "../lib/anniversary";
import { holidayName } from "../lib/holidays";
import { setSetting, useSetting } from "../lib/settings";
import { useAccount } from "../lib/account";
import { watchCalendar } from "../lib/remote";
import AccountSheet from "./AccountSheet";
import { formatMinutes, parseTime, sortKeepingFixes } from "../lib/time";
import type { DayDoc } from "../lib/types";
import CellWords from "./CellWords";
import InkThumb from "./InkThumb";
import NameSetup from "./NameSetup";
import Tutorial from "./Tutorial";
import { startTutorial, tutorialEvent } from "../lib/tutorial";
import { textStyleClass } from "./textStyles";
import { setLayout, useLayout, useTheme } from "../lib/theme";
import WeekList from "./WeekList";
import SnapPager from "./SnapPager";
import PeriodSheet from "./PeriodSheet";
import { dragged, periodBg, weekSegments, type Period } from "../lib/period";
import { useRangeDrag } from "../lib/rangeDrag";
import ThemeSheet from "./ThemeSheet";
import ImageSheet from "./ImageSheet";
import InstallSheet from "./InstallSheet";
import { useIsApp } from "../lib/install";
import { DayDecor, Scene } from "./YearEndDecor";
import css from "./MonthView.module.css";

/** How long the title is held before the image sheet opens. */
const HOLD_IMAGE_MS = 1000;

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
  // Back to this month (or week) from another: today's number blinks, to be found at a glance.
  const [flash, setFlash] = useState(false);
  const flashTimer = useRef(0);
  const flashToday = () => {
    setFlash(true);
    window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setFlash(false), 2400);
  };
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
  const [themeOpen, setThemeOpen] = useState(false);
  const [installOpen, setInstallOpen] = useState(false);
  const isApp = useIsApp();
  const festive = !!useTheme().festive;

  // The month as an image (share, save, wallpaper): hold the title a moment, or pick it from the menu.
  const [imageOpen, setImageOpen] = useState(false);
  const [holding, setHolding] = useState(false);
  const hold = useRef<{ timer: number; x: number; y: number } | null>(null);
  // the finger that opened it is still down: its lift must not close the sheet it lands on
  const heldOpen = useRef(false);
  const endHold = () => {
    if (hold.current) window.clearTimeout(hold.current.timer);
    hold.current = null;
    setHolding(false);
  };
  const titleHold = {
    onPointerDown: (e: React.PointerEvent) => {
      if (e.pointerType === "mouse") return; // a click opens the pickers; computers have the image button
      endHold();
      const timer = window.setTimeout(() => {
        hold.current = null;
        setHolding(false);
        heldOpen.current = true;
        const lifted = () => window.setTimeout(() => (heldOpen.current = false), 400);
        window.addEventListener("pointerup", lifted, { once: true });
        window.addEventListener("pointercancel", lifted, { once: true });
        navigator.vibrate?.(12);
        setImageOpen(true);
      }, HOLD_IMAGE_MS);
      hold.current = { timer, x: e.clientX, y: e.clientY };
      setHolding(true);
    },
    onPointerMove: (e: React.PointerEvent) => {
      const h = hold.current;
      if (h && Math.hypot(e.clientX - h.x, e.clientY - h.y) > 10) endHold();
    },
    onPointerUp: endHold,
    onPointerCancel: endHold,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  };

  // Period schedules: drag across days to make one; tap its bar to change it.
  const [periods, setPeriods] = useState<Period[]>([]);
  const [periodSheet, setPeriodSheet] = useState<{ start: string; end: string; period?: Period } | null>(null);
  // Shift marks (주간·야간·비번·휴무): with 근무 on, tapping a day stamps it (dragging stamps a run of days).
  const [shifts, setShifts] = useState<Shifts>({});
  const [stamping, setStamping] = useState(false);
  const [stamp, setStamp] = useState<ShiftKind | null>("day"); // null: 지우기
  const markDays = (days: string[], kind: ShiftKind | null) => {
    setShifts((old) => {
      const next = { ...old };
      for (const d of days) {
        if (kind) next[d] = kind;
        else delete next[d];
      }
      return next;
    });
    void saveShifts(Object.fromEntries(days.map((d) => [d, kind])));
  };
  // one tap: the picked mark, or off again if the day already has it
  const stampDay = (d: string) => markDays([d], stamp && shifts[d] !== stamp ? stamp : null);

  const drag = useRangeDrag({
    onPick: (start, end) => {
      if (!stamping) {
        tutorialEvent("period-sheet");
        return setPeriodSheet({ start, end });
      }
      const days: string[] = [];
      for (let d = start; d <= end; d = addDays(d, 1)) days.push(d);
      markDays(days, stamp);
    },
    // a bar dragged along (moved) or by an end (stretched or shrunk)
    onBar: ({ id, grip, from, to }) => {
      const p = periods.find((x) => x.id === id);
      if (!p) return;
      const q = dragged(p, grip, from, to);
      if (q.start === p.start && q.end === p.end) return;
      keepPeriods(periods.map((x) => (x.id === id ? q : x)));
      tutorialEvent("period-dragged");
    },
  });
  // while a bar is dragged, it shows where it would land
  const shownPeriods = drag.bar
    ? periods.map((p) => (p.id === drag.bar!.id ? dragged(p, drag.bar!.grip, drag.bar!.from, drag.bar!.to) : p))
    : periods;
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

  useEffect(() => {
    if (source !== "loading") loadShifts().then(setShifts);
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
        {/* Year and month are pickers (the phone's own wheel); the year one can also open the whole year. */}
        <h1 className={css.title} {...titleHold}>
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
          {/* holding the title: a ring fills up, then the image sheet opens */}
          {holding && (
            <svg className={css.holdRing} viewBox="0 0 24 24" aria-hidden>
              <circle cx="12" cy="12" r="9" />
            </svg>
          )}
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
        {/* 근무: stamp 주간·야간·비번·휴무 on the days right here */}
        <button
          type="button"
          className={`${css.iconBtn} ${stamping ? css.iconOn : ""}`}
          aria-pressed={stamping}
          aria-label="근무"
          title="근무 표시"
          data-tut="shift"
          onClick={() => {
            setLayout("grid");
            if (!stamping) tutorialEvent("shift-on");
            setStamping(!stamping);
          }}
        >
          {/* a calendar with a person on it: who works which day */}
          <svg viewBox="0 0 64 64" fill="none" aria-hidden>
            <g stroke="currentColor" strokeWidth="4.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M29 52H15a9 9 0 0 1-9-9V17a9 9 0 0 1 9-9h34a9 9 0 0 1 9 9v10" />
              <path d="M19 2.5v11M44 2.5v11" />
            </g>
            <g fill="#D8CBC6">
              <rect x="15" y="20" width="9" height="9" rx="2.5" />
              <rect x="28" y="20" width="9" height="9" rx="2.5" />
              <rect x="41" y="20" width="9" height="9" rx="2.5" />
              <rect x="15" y="33" width="9" height="9" rx="2.5" />
              <rect x="28" y="33" width="9" height="9" rx="2.5" />
            </g>
            <g fill="#FFD1C8" stroke="#FF7465" strokeWidth="4" strokeLinejoin="round">
              <circle cx="48" cy="38" r="7" />
              <path d="M36 58v-2a9 9 0 0 1 9-9h6a9 9 0 0 1 9 9v2a2 2 0 0 1-2 2H38a2 2 0 0 1-2-2Z" />
            </g>
          </svg>
        </button>
        {/* back to this month (주: this week), or when already there, today's page */}
        <Link
          className={css.iconBtn}
          href={here ? `/day/${today}` : "/"}
          onClick={() => !here && flashToday()}
          aria-label={here ? "오늘 쓰기" : weekly ? "이번 주로" : "이번 달로"}
          title={here ? "오늘 쓰기" : weekly ? "이번 주로" : "이번 달로"}
        >
          {/* a calendar, and a tap on one of its days */}
          <svg viewBox="0 0 64 64" fill="none" aria-hidden>
            <g stroke="currentColor" strokeWidth="4.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M36 54H13a8 8 0 0 1-8-8V17a8 8 0 0 1 8-8h35a8 8 0 0 1 8 8v19" />
              <path d="M18 3v12M43 3v12" />
            </g>
            <g fill="#D8CBC6">
              <rect x="13" y="23" width="7" height="7" rx="2.5" />
              <rect x="25" y="23" width="7" height="7" rx="2.5" />
              <rect x="13" y="34" width="7" height="7" rx="2.5" />
              <rect x="13" y="45" width="7" height="7" rx="2.5" />
            </g>
            <circle cx="38" cy="39" r="7" fill="#FF7465" />
            <path d="m42 26 1-4m5 8 4-3m-2 9 5-1" stroke="#FF7465" strokeWidth="2.5" strokeLinecap="round" />
            <path
              d="M41 41a2 2 0 0 1 2.6-2.1l17 7a2 2 0 0 1-.1 3.8l-7.8 2.8-2.8 7.8a2 2 0 0 1-3.8.1z"
              fill="#FF7465"
              stroke="#fff"
              strokeWidth="2"
              strokeLinejoin="round"
            />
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
          className={`${css.iconBtn} ${css.wideOnly}`}
          onClick={() => setImageOpen(true)}
          aria-label="달력 이미지로 저장"
          title="달력 이미지로 저장"
        >
          {/* a picture: the month as an image */}
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <rect x="3.5" y="4.5" width="17" height="15" rx="3" />
            <circle cx="9" cy="9.5" r="1.6" />
            <path d="M20.5 15.5l-4.5-4.5-7.5 8.5" />
          </svg>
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
        {!isApp && (
          <button
            type="button"
            className={`${css.iconBtn} ${css.wideOnly}`}
            data-tut="install"
            onClick={() => setInstallOpen(true)}
            aria-label="앱으로 설치"
            title="앱으로 설치"
          >
            {/* an arrow into a tray */}
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d="M12 4v10.5M7.5 10.5L12 15l4.5-4.5M4.5 16v2A2.5 2.5 0 0 0 7 20.5h10a2.5 2.5 0 0 0 2.5-2.5v-2" />
            </svg>
          </button>
        )}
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
          data-tut="menu"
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
                  setLayout("grid");
                  setStamping(true);
                }}
              >
                근무 입력
              </button>
              <button
                type="button"
                className={css.menuItem}
                onClick={() => {
                  setMenuOpen(false);
                  setImageOpen(true);
                }}
              >
                달력 이미지로 저장
              </button>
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
              {!isApp && (
                <button
                  type="button"
                  className={css.menuItem}
                  data-tut="install-item"
                  onClick={() => {
                    setMenuOpen(false);
                    setInstallOpen(true);
                  }}
                >
                  앱으로 설치
                </button>
              )}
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
        <div className={css.tabRow}>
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
                data-tut={id === "week" ? "week" : undefined}
                onClick={() => {
                  setLayout(id);
                  if (id === "week") tutorialEvent("layout-week");
                }}
              >
                {label}
              </button>
            ))}
          </nav>
        </div>
      )}

      {weekly ? (
        <WeekList
          start={week}
          docs={docs}
          anns={anns}
          periods={periods}
          shifts={shifts}
          today={today}
          flash={flash}
          // scrolled a page up or down: that week becomes the one in the address
          onWeek={(w) => {
            router.replace(`/?w=${w}`, { scroll: false });
            tutorialEvent("page-moved");
          }}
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
            onMove={(step) => {
              router.replace(`/?m=${monthKey(y, mi + step)}`, { scroll: false });
              tutorialEvent("page-moved");
            }}
            page={(n) => {
              const month = monthKey(y, mi + n);
              const [py, pm] = parseMonth(month)!;
              const grid = monthGrid(py, pm);
              // each week row: its period bars, and how many lanes the days keep free for them
              const rows = Array.from({ length: 6 }, (_, r) =>
                weekSegments(shownPeriods, grid.slice(r * 7, r * 7 + 7)),
              );
              return (
                <div
                  className={`${css.grid} ${stamping ? css.stamping : ""}`}
                  {...(n === 0
                    ? {
                        ...drag.handlers,
                        // 근무: a tap stamps the day instead of opening it
                        onClickCapture: (e: React.MouseEvent) => {
                          drag.handlers.onClickCapture(e);
                          if (!stamping || e.defaultPrevented) return;
                          const d = (e.target as HTMLElement).closest<HTMLElement>("[data-date]")?.dataset.date;
                          e.preventDefault();
                          e.stopPropagation();
                          if (d) stampDay(d);
                        },
                      }
                    : {})}
                >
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
                          d === today && flash && css.flash,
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
                        <CellWords ink={!!doc?.strokes.length}>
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
                        </CellWords>
                        {doc && doc.strokes.length > 0 && <InkThumb strokes={doc.strokes} />}
                        {festive && !outside && <DayDecor date={d} />}
                        {shifts[d] && (
                          <span className={css.shift} style={{ background: shiftOf(shifts[d])?.color }}>
                            <span className={css.phoneOnly}>{shiftOf(shifts[d])?.short}</span>
                            <span className={css.wideOnly}>{shiftOf(shifts[d])?.label}</span>
                          </span>
                        )}
                      </Link>
                    );
                  })}
                  {rows.flatMap(({ segments }, r) =>
                    segments.map((g) => (
                      <button
                        key={`${g.period.id}-${r}`}
                        type="button"
                        data-bar={g.period.id}
                        className={[
                          css.bar,
                          g.fromBefore && css.barFromBefore,
                          g.goesOn && css.barGoesOn,
                          drag.bar?.id === g.period.id && css.barDragging,
                        ]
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
                        {/* its ends: drag one to stretch or shrink the period */}
                        {!g.fromBefore && (
                          <span className={`${css.grip} ${css.gripStart}`} data-grip="start" aria-hidden />
                        )}
                        {/* the title, at the start of each row the bar runs in */}
                        <span className={css.barTitle}>{g.period.title}</span>
                        {!g.goesOn && <span className={`${css.grip} ${css.gripEnd}`} data-grip="end" aria-hidden />}
                      </button>
                    )),
                  )}
                </div>
              );
            }}
          />
        </>
      )}
      {stamping && (
        <div className={css.stampBar} role="toolbar" aria-label="근무 입력" data-ui>
          <p className={css.stampHint}>날짜를 누르면 표시돼요 · 끌면 여러 날 한 번에</p>
          <div className={css.stamps} data-tut="stamps">
            {SHIFTS.map((t) => (
              <button
                key={t.kind}
                type="button"
                className={`${css.stampChip} ${stamp === t.kind ? css.stampOn : ""}`}
                style={{ background: t.color }}
                aria-pressed={stamp === t.kind}
                onClick={() => setStamp(t.kind)}
              >
                {t.label}
              </button>
            ))}
            <button
              type="button"
              className={`${css.stampChip} ${css.stampErase} ${stamp === null ? css.stampOn : ""}`}
              aria-pressed={stamp === null}
              onClick={() => setStamp(null)}
            >
              지우기
            </button>
            <button
              type="button"
              className={css.stampDone}
              onClick={() => {
                setStamping(false);
                tutorialEvent("shift-done");
              }}
            >
              완료
            </button>
          </div>
        </div>
      )}
      <Tutorial page="month" overSheet={accountOpen || themeOpen || imageOpen || installOpen || !!periodSheet || stamping} />
      <NameSetup />
      {accountOpen && <AccountSheet onClose={() => setAccountOpen(false)} />}
      {themeOpen && <ThemeSheet onClose={() => setThemeOpen(false)} />}
      {installOpen && (
        <InstallSheet
          signedIn={acct.status === "ready"}
          onClose={() => {
            setInstallOpen(false);
            tutorialEvent("install-close");
          }}
        />
      )}
      {imageOpen && (
        <ImageSheet
          month={{ year: y, month: mi, docs, periods, shifts, anns, today }}
          onClose={() => !heldOpen.current && setImageOpen(false)}
        />
      )}
      {periodSheet && (
        <PeriodSheet
          start={periodSheet.start}
          end={periodSheet.end}
          period={periodSheet.period}
          onSave={(p) => {
            keepPeriods([...periods.filter((x) => x.id !== p.id), p]);
            tutorialEvent("period-saved");
          }}
          onRemove={(id) => keepPeriods(periods.filter((x) => x.id !== id))}
          onClose={() => setPeriodSheet(null)}
        />
      )}
    </main>
  );
}
