"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavGestures } from "../lib/gestures";
import { addDays, dayTitle, fromKey, monthGrid, monthKey, monthName, parseMonth, todayKey, weekStart, weekdays, yearMonth } from "../lib/dates";
import { styledKeyword, styledRest } from "../lib/runs";
import { useIsPhone } from "../lib/device";
import { lunarLabel } from "../lib/lunar";
import { loadAnniversaries, loadDays, loadPeriods, loadShifts, savePeriods, saveShifts, saveShiftTypes } from "../lib/store";
import { putBack, type Cleared } from "../lib/clear";
import ClearSheet from "./ClearSheet";
import { keepUsed, shiftBg, shiftsOn, type ShiftBook, type ShiftType } from "../lib/shift";
import { annEmoji, anniversariesOn } from "../lib/anniversary";
import { holidayName } from "../lib/holidays";
import { setSetting, useSetting } from "../lib/settings";
import { closeAsk, useAccount } from "../lib/account";
import { watchCalendar } from "../lib/remote";
import { NOTHING, see, useSeen } from "../lib/lastSeen";
import AccountSheet from "./AccountSheet";
import { formatMinutes, parseTime, sortKeepingFixes } from "../lib/time";
import CellWords from "./CellWords";
import InkThumb from "./InkThumb";
import GuideSheet, { BookIcon } from "./GuideSheet";
import { textStyleClass } from "./textStyles";
import { setLayout, useLayout, useTheme } from "../lib/theme";
import WeekList from "./WeekList";
import SnapPager from "./SnapPager";
import PeriodSheet from "./PeriodSheet";
import { dragged, periodBg, weekSegments, type Period } from "../lib/period";
import { useRangeDrag } from "../lib/rangeDrag";
import MemberBar from "./MemberBar";
import ShiftMarks from "./ShiftMarks";
import ShiftSheet from "./ShiftSheet";
import { docsBy, periodsBy, useMemberView, viewMember } from "../lib/memberView";
import ThemeSheet from "./ThemeSheet";
import ImageSheet from "./ImageSheet";
import InstallSheet from "./InstallSheet";
import StartSteps from "./StartSteps";
import { useIsApp } from "../lib/install";
import { DayArt, Scene, TabFriend } from "./ForestDecor";
import { L } from "../lib/lang";
import css from "./MonthView.module.css";

/** How long the title is held before the image sheet opens. */
const HOLD_IMAGE_MS = 1000;

/** no answer: what was there stays */
const offline = () => {};

export default function MonthView() {
  const address = useSearchParams();
  // A page turned by hand shows at once; the address (which Next follows a little later) catches up.
  const [ahead, setAhead] = useState<string | null>(null);
  const params = ahead ? new URLSearchParams(ahead) : address;
  const caughtUp = ahead !== null && address.toString() === ahead;
  useEffect(() => {
    if (ahead === null) return;
    const t = window.setTimeout(() => setAhead(null), caughtUp ? 0 : 700);
    return () => window.clearTimeout(t);
  }, [ahead, caughtUp]);
  const turnTo = (q: string) => {
    setAhead(q);
    window.history.replaceState(null, "", `/?${q}`);
  };
  const today = todayKey();
  const layout = useLayout();
  const friend = useTheme().friend;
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
  // What was shown last is there from the start, and the fresh data takes its place (lib/lastSeen.ts).
  const last = useSeen();
  const isPhone = useIsPhone();
  // 음력 is off on phones unless switched on; small cells have no room for it.
  const showLunar = useSetting("showLunar", !isPhone);
  const acct = useAccount();
  const openCal = acct.calendars.find((c) => c.id === acct.calendarId);
  const source =
    acct.status === "loading" ? "loading" : acct.status === "ready" && acct.calendarId ? acct.calendarId : "local";
  const [rev, setRev] = useState(0); // bumped when someone changes something
  // (signed out, this device's own pages can be shown while the server is still asked)
  const seen = last.source === source || (source === "loading" && last.source === "local") ? last : NOTHING;
  const { docs: allDocs, anns, periods, shifts } = seen;
  const setShifts = (change: (old: ShiftBook) => ShiftBook) => see(source, (old) => ({ shifts: change(old.shifts) }));
  // sharing: one member's schedule, or everyone's
  const who = useMemberView();
  const docs = useMemo(() => docsBy(allDocs, who), [allDocs, who]);
  const [accountOpen, setAccountOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const [installOpen, setInstallOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const isApp = useIsApp();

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
  const [periodSheet, setPeriodSheet] = useState<{ start: string; end: string; period?: Period } | null>(null);
  // Shift marks (주간·야간·비번, or people's own): with 근무 on, tapping a day stamps it (dragging stamps a run of days).
  const [stamping, setStamping] = useState(false);
  const stamps = shifts.types.filter((t) => !t.hidden);
  const [chosen, setStamp] = useState<string | null>("day"); // null: 지우기
  const stamp = chosen && (stamps.some((t) => t.kind === chosen) ? chosen : (stamps[0]?.kind ?? null));
  const [shiftSheet, setShiftSheet] = useState(false);
  const keepShiftTypes = (edited: ShiftType[]) => {
    const types = keepUsed(edited, shifts);
    setShifts((old) => ({ ...old, types }));
    setShiftSheet(false);
    void saveShiftTypes(types);
  };
  const markDays = (days: string[], kind: string | null) => {
    setShifts((old) => {
      const marks = { ...old.marks };
      for (const d of days) {
        if (kind) marks[d] = kind;
        else delete marks[d];
      }
      return { ...old, marks };
    });
    void saveShifts(Object.fromEntries(days.map((d) => [d, kind])));
  };
  // one tap: the picked mark, or off again if the day already has it
  const stampDay = (d: string) => markDays([d], stamp && shifts.marks[d] !== stamp ? stamp : null);

  // 지우기: a day (held down) or the whole month, and for a while after, undo.
  const [clearing, setClearing] = useState<{ kind: "day"; day: string } | { kind: "month" } | null>(null);
  const [cleared, setCleared] = useState<Cleared | null>(null);
  const [undoing, setUndoing] = useState(false);
  useEffect(() => {
    if (!cleared || undoing) return;
    const t = window.setTimeout(() => setCleared(null), 10_000);
    return () => window.clearTimeout(t);
  }, [cleared, undoing]);
  const undoClear = async () => {
    if (!cleared) return;
    setUndoing(true);
    try {
      await putBack(cleared);
      setCleared(null);
    } catch {
      // still there to try again
    }
    setUndoing(false);
    setRev((r) => r + 1);
  };

  const drag = useRangeDrag({
    onHold: (d) => {
      if (stamping) markDays([d], stamp);
      else setClearing({ kind: "day", day: d });
    },
    onPick: (start, end) => {
      if (!stamping) {
        if (who !== acct.userId) viewMember(null); // a new one is mine: keep it in sight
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
    },
  });
  // while a bar is dragged, it shows where it would land
  const shownPeriods = drag.bar
    ? periodsBy(periods, who).map((p) => (p.id === drag.bar!.id ? dragged(p, drag.bar!.grip, drag.bar!.from, drag.bar!.to) : p))
    : periodsBy(periods, who);
  const picked = drag.range && {
    from: drag.range.a < drag.range.b ? drag.range.a : drag.range.b,
    to: drag.range.a < drag.range.b ? drag.range.b : drag.range.a,
  };
  const keepPeriods = (list: Period[]) => {
    see(source, () => ({ periods: list }));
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
    loadDays(dates).then(
      (d) =>
        alive &&
        see(
          source,
          (old) => {
            const docs = { ...old.docs };
            for (const k of dates) delete docs[k]; // emptied since: they don't come back
            return { docs: { ...docs, ...d } };
          },
          dates,
        ),
      offline,
    );
    return () => {
      alive = false;
    };
  }, [weekly, week, cur, source, rev]);

  useEffect(() => {
    if (source === "loading") return;
    let alive = true;
    loadAnniversaries().then((anns) => alive && see(source, () => ({ anns })), offline);
    loadPeriods().then((periods) => alive && see(source, () => ({ periods })), offline);
    loadShifts().then((shifts) => alive && see(source, () => ({ shifts })), offline);
    return () => {
      alive = false;
    };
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

  // Opens by itself when signing in didn't work. (Questions after signing in: StartSteps.)
  const sheetOpen = accountOpen || !!acct.loginFailed;

  const caret = (
    <span className={css.caret} aria-hidden>
      ▾
    </span>
  );

  return (
    <main className={css.wrap} data-patterned>
      {friend && <Scene friend={friend} />}
      <header className={css.header}>
        <Link
          className={`${css.nav} ${css.wideOnly}`}
          href={weekly ? `/?w=${addDays(week, -7)}` : `/?m=${monthKey(y, mi - 1)}`}
          aria-label={weekly ? L("지난주", "Last week") : L("이전 달", "Previous month")}
        >
          ‹
        </Link>
        {/* Year and month are pickers (the phone's own wheel); the year one can also open the whole year. */}
        <h1 className={css.title} {...titleHold}>
          {/* in English the month comes first */}
          <label className={css.pick} style={{ order: L(0, 1) }}>
            <span className={css.year}>{L(`${y}년`, `${y}`)}</span>
            {L(null, caret)}
            <select
              aria-label={L("연도 고르기", "Choose a year")}
              value={y}
              onChange={(e) =>
                e.target.value === "all"
                  ? router.push(`/year?y=${y}`)
                  : router.push(`/?m=${monthKey(Number(e.target.value), mi)}`)
              }
            >
              {Array.from({ length: 21 }, (_, i) => y - 10 + i).map((yy) => (
                <option key={yy} value={yy}>
                  {L(`${yy}년`, `${yy}`)}
                </option>
              ))}
              <option value="all">{L("한 해 달력 보기", "See the whole year")}</option>
            </select>
          </label>
          <label className={css.pick}>
            <b>
              <span className={css.wideOnly}>{monthName(mi)}</span>
              <span className={css.phoneOnly}>{monthName(mi, true)}</span>
            </b>
            {L(caret, null)}
            <select
              aria-label={L("월 고르기", "Choose a month")}
              value={mi}
              onChange={(e) => router.push(`/?m=${monthKey(y, Number(e.target.value))}`)}
            >
              {Array.from({ length: 12 }, (_, i) => (
                <option key={i} value={i}>
                  {monthName(i)}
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
          aria-label={weekly ? L("다음 주", "Next week") : L("다음 달", "Next month")}
        >
          ›
        </Link>
        <label className={`${css.switch} ${css.wideOnly}`} title={L("음력 날짜 표시", "Show lunar dates")}>
          <span>{L("음력", "Lunar")}</span>
          <input
            type="checkbox"
            role="switch"
            checked={showLunar}
            onChange={(e) => setSetting("showLunar", e.target.checked)}
          />
          <span className={css.track} aria-hidden />
        </label>
        {/* 근무: stamp 주간·야간·비번 on the days right here */}
        <button
          type="button"
          className={`${css.iconBtn} ${stamping ? css.iconOn : ""}`}
          aria-pressed={stamping}
          aria-label={L("근무", "Shifts")}
          title={L("근무 표시", "Mark shifts")}
          onClick={() => {
            setLayout("grid");
            // the marks stamped are mine
            if (who && who !== acct.userId) viewMember(acct.userId ?? null);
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
          aria-label={here ? L("오늘 쓰기", "Write today") : weekly ? L("이번 주로", "This week") : L("이번 달로", "This month")}
          title={here ? L("오늘 쓰기", "Write today") : weekly ? L("이번 주로", "This week") : L("이번 달로", "This month")}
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
          aria-label={L("계정과 공유", "Account & sharing")}
          title={L("계정과 공유", "Account & sharing")}
        >
          {/* two people: share the schedule; signed in, how many write in it (🔒: only me) */}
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
              {openCal?.kind === "private" ? "🔒" : (openCal?.members.length ?? 1)}
            </span>
          )}
        </button>
        <button
          type="button"
          className={`${css.iconBtn} ${css.wideOnly}`}
          onClick={() => setImageOpen(true)}
          aria-label={L("달력 이미지로 저장", "Save as a picture")}
          title={L("달력 이미지로 저장", "Save as a picture")}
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
          aria-label={L("테마", "Theme")}
          title={L("테마", "Theme")}
        >
          🎨
        </button>
        {!isApp && (
          <button
            type="button"
            className={`${css.iconBtn} ${css.wideOnly}`}
            onClick={() => setInstallOpen(true)}
            aria-label={L("앱으로 설치", "Install the app")}
            title={L("앱으로 설치", "Install the app")}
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
        {/* the guide */}
        <button
          type="button"
          className={css.iconBtn}
          onClick={() => setGuideOpen(true)}
          aria-label={L("사용법", "How to use")}
          title={L("사용법", "How to use")}
        >
          <BookIcon />
        </button>
        {/* phones: 음력 and the rest tucked into one menu */}
        <button
          type="button"
          className={`${css.help} ${css.phoneOnly}`}
          onClick={() => setMenuOpen((o) => !o)}
          aria-label={L("더 보기", "More")}
          aria-expanded={menuOpen}
        >
          ⋯
        </button>
        {menuOpen && (
          <div className={css.menuCatch} onClick={() => setMenuOpen(false)} data-nogesture>
            <div className={css.menu} onClick={(e) => e.stopPropagation()}>
              <label className={css.switch}>
                <span>{L("음력 날짜", "Lunar dates")}</span>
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
                  setImageOpen(true);
                }}
              >
                {L("달력 이미지로 저장", "Save as a picture")}
              </button>
              <button
                type="button"
                className={css.menuItem}
                onClick={() => {
                  setMenuOpen(false);
                  setThemeOpen(true);
                }}
              >
                {L("테마", "Theme")}
              </button>
              {!isApp && (
                <button
                  type="button"
                  className={css.menuItem}
                  onClick={() => {
                    setMenuOpen(false);
                    setInstallOpen(true);
                  }}
                >
                  {L("앱으로 설치", "Install the app")}
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* 월 · 주: the month grid, or one week at a time */}
      <div className={css.tabRow}>
        {friend && <TabFriend friend={friend} />}
        <nav className={css.tabs} aria-label={L("보기", "View")}>
          {(
            [
              ["grid", L("월", "Month")],
              ["week", L("주", "Week")],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`${css.tab} ${layout === id ? css.tabOn : ""}`}
              aria-pressed={layout === id}
              onClick={() => {
                setLayout(id);
              }}
            >
              {label}
            </button>
          ))}
        </nav>
        {!weekly && (
          <button type="button" className={css.clearMonth} onClick={() => setClearing({ kind: "month" })}>
            {/* a bin */}
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M4.5 7h15M9.5 7V5a1.5 1.5 0 0 1 1.5-1.5h2A1.5 1.5 0 0 1 14.5 5v2M6.5 7l.8 11.2a2 2 0 0 0 2 1.8h5.4a2 2 0 0 0 2-1.8L17.5 7M10 11v5M14 11v5" />
            </svg>
            {L("초기화", "Clear")}
          </button>
        )}
      </div>

      {weekly ? (
        <WeekList
          friend={friend}
          start={week}
          docs={docs}
          anns={anns}
          periods={periodsBy(periods, who)}
          shifts={shifts}
          who={who}
          today={today}
          flash={flash}
          // scrolled a page up or down: that week becomes the one in the address
          onWeek={(w) => {
            turnTo(`w=${w}`);
          }}
        />
      ) : (
        <>
          <div className={css.weekdays}>
            {weekdays().map((w, i) => (
              <div key={w} className={i === 0 ? css.sun : i === 6 ? css.sat : ""}>
                {w}
              </div>
            ))}
          </div>

          {/* drag up for next month, down for last month; letting go turns a whole month */}
          <SnapPager
            at={cur}
            onMove={(step) => {
              turnTo(`m=${monthKey(y, mi + step)}`);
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
                  key={month}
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
                          dow === 6 && !holidayName(d) && css.sat,
                        ]
                          .filter(Boolean)
                          .join(" ")}
                      >
                        {friend && (
                          <DayArt
                            friend={friend}
                            date={d}
                            plain={
                              outside ||
                              lanes > 0 ||
                              !!doc?.entries.length ||
                              !!doc?.strokes.length ||
                              anniversariesOn(anns, d).length > 0 ||
                              shiftsOn(shifts, d, who).length > 0
                            }
                          />
                        )}
                        <span className={css.numRow}>
                          <span className={css.num}>{Number(d.slice(8))}</span>
                          {showLunar && (
                            <span className={css.lunar} title={L("음력", "Lunar")}>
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
                        <ShiftMarks
                          marks={shiftsOn(shifts, d, who)}
                          everyone={!who}
                          className={css.shifts}
                          each={css.shift}
                          short
                        />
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
      {!stamping && <MemberBar who={who} />}
      {stamping && (
        <div className={css.stampBar} role="toolbar" aria-label={L("근무 입력", "Mark shifts")} data-ui>
          <p className={css.stampHint}>
            <span>{L("날짜를 누르면 표시돼요 · 끌면 여러 날 한 번에", "Tap a day to mark it · drag for several")}</span>
            <button type="button" className={css.stampEdit} onClick={() => setShiftSheet(true)}>
              {L("라벨 편집", "Edit labels")}
            </button>
          </p>
          <div className={css.stamps}>
            {stamps.map((t) => (
              <button
                key={t.kind}
                type="button"
                className={`${css.stampChip} ${stamp === t.kind ? css.stampOn : ""}`}
                style={{ background: shiftBg(t) }}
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
              {L("지우기", "Erase")}
            </button>
            <button
              type="button"
              className={css.stampDone}
              onClick={() => setStamping(false)}
            >
              {L("완료", "Done")}
            </button>
          </div>
        </div>
      )}
      {sheetOpen && (
        <AccountSheet
          onClose={() => {
            setAccountOpen(false);
            closeAsk();
          }}
        />
      )}
      {themeOpen && <ThemeSheet onClose={() => setThemeOpen(false)} />}
      {installOpen && (
        <InstallSheet
          signedIn={acct.status === "ready"}
          onClose={() => setInstallOpen(false)}
        />
      )}
      {shiftSheet && <ShiftSheet types={stamps} onSave={keepShiftTypes} onClose={() => setShiftSheet(false)} />}
      {clearing && (
        <ClearSheet
          title={clearing.kind === "day" ? dayTitle(clearing.day) : L(`${y}년 ${mi + 1}월 일정 초기화`, `Clear ${yearMonth(y, mi)}`)}
          days={
            clearing.kind === "day"
              ? [clearing.day]
              : monthGrid(y, mi).filter((d) => d.slice(0, 7) === monthKey(y, mi))
          }
          button={clearing.kind === "day" ? L("이 날 모두 지우기", "Clear this day") : L(`${mi + 1}월 일정 모두 지우기`, `Clear all of ${monthName(mi)}`)}
          onPeriod={
            clearing.kind === "day"
              ? () => {
                  setClearing(null);
                  if (who !== acct.userId) viewMember(null);
                  setPeriodSheet({ start: clearing.day, end: clearing.day });
                }
              : undefined
          }
          onCleared={(c) => {
            setClearing(null);
            setCleared(c);
            setRev((r) => r + 1);
          }}
          onClose={() => setClearing(null)}
        />
      )}
      <StartSteps
        quiet={sheetOpen || !!cleared || stamping || themeOpen || installOpen || guideOpen || imageOpen || menuOpen || !!clearing || !!periodSheet}
      />
      {cleared && (
        <div className={css.undo} role="status" data-ui>
          <span>{L("지웠어요.", "Cleared.")}</span>
          <button type="button" disabled={undoing} onClick={undoClear}>
            {undoing ? L("되돌리는 중…", "Undoing…") : L("되돌리기", "Undo")}
          </button>
        </div>
      )}
      {guideOpen && (
        <GuideSheet
          canShare={acct.status !== "off"}
          canInstall={!isApp}
          onOpen={(to) => {
            setGuideOpen(false);
            if (to === "theme") setThemeOpen(true);
            else if (to === "account") setAccountOpen(true);
            else setInstallOpen(true);
          }}
          onClose={() => setGuideOpen(false)}
        />
      )}
      {imageOpen && (
        <ImageSheet
          month={{ year: y, month: mi, docs: allDocs, periods: periodsBy(periods, who), shifts, who, anns, today }}
          onClose={() => !heldOpen.current && setImageOpen(false)}
        />
      )}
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
