"use client";

import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import type { Node as PMNode } from "@tiptap/pm/model";
import { TextSelection } from "@tiptap/pm/state";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { addDays, dayTitle, fromKey } from "../lib/dates";
import { useNavGestures } from "../lib/gestures";
import { hitsStroke, strokePath } from "../lib/ink";
import { getPad, getPhone, useIsPad, useIsTouch } from "../lib/device";
import { myId, myName, useMyName } from "../lib/me";
import { isShared, memberName, useAccount, useIsShared } from "../lib/account";
import { knownPos, watchCalendar, type RemoteChange } from "../lib/remote";
import { errText } from "../lib/account";
import NameSetup from "./NameSetup";
import {
  loadAnniversaries,
  loadDay,
  loadPeriods,
  loadPhoto,
  loadShifts,
  saveAnniversaries,
  saveDay,
  savePhoto,
} from "../lib/store";
import { shrinkPhoto } from "../lib/photo";
import { shiftOf, type Shifts } from "../lib/shift";
import { periodBg, periodsOn, type Period } from "../lib/period";
import { annEmoji, anniversariesOn, type Anniversary } from "../lib/anniversary";
import { holidayName } from "../lib/holidays";
import AnniversarySheet from "./AnniversarySheet";
import { penFor, styleLabel } from "../lib/styles";
import { sortKeepingFixes } from "../lib/time";
import { newId, type Entry, type InkPoint, type Stroke, type StyleKey } from "../lib/types";
import {
  ALLOW_FOREIGN,
  REFRESH,
  docToEntries,
  entriesToDoc,
  isForeign,
  missingFix,
  plannerExtensions,
  styleMarkFor,
  touchesForeign,
  trimEntry,
  type PlannerContext,
} from "./editor/plannerExtensions";
import { keyboardUp, useVisibleArea } from "../lib/viewport";
import { LiveInk } from "../lib/liveInk";
import PencilGrain, { PENCIL_FILTER } from "./PencilGrain";
import StylePicker from "./StylePicker";
import Tutorial from "./Tutorial";
import { tutorialEvent, useTutorial } from "../lib/tutorial";
import { textStyleClass } from "./textStyles";
import css from "./DayView.module.css";

type PickerTarget =
  | { kind: "pen" }
  | { kind: "current"; at: number } // style for text typed from now on
  | { kind: "range"; from: number; to: number } // restyle text already written
  | { kind: "locked"; id: string }; // someone else's line

const DOUBLE_TAP_MS = 350;
/** fingers are slower and less exact than a mouse or a pencil */
const TOUCH_DOUBLE_TAP_MS = 480;
const TOUCH_SLOP = 48;
/** a selection the first of two taps just took away still counts for this long */
const LOST_SELECTION_MS = 900;
/** a pencil near the page doesn't end typing this soon after a key or a tap: it's just being held */
const HOVER_WAIT_MS = 2500;
const ERASER_RADIUS = 16;
/** How much of a new pressure reading counts (1: all of it, no easing). */
const PRESSURE_EASE = 0.3;
const SAVE_DELAY_MS = 400;
/** 저장 next to the writing shows this long after you stop writing… */
const FOLLOW_DELAY_MS = 700;
/** (longer after handwriting: it shows right where the next word would go) */
const FOLLOW_INK_DELAY_MS = 1100;
/** …and ignores taps for this long after it shows. */
const FOLLOW_GUARD_MS = 400;
/** its size, and the room kept between it and the words */
const FOLLOW_W = 80;
const FOLLOW_H = 34;
const FOLLOW_GAP = 18;

const isStylus = (t: Touch) => (t as Touch & { touchType?: string }).touchType === "stylus";

/** Where a line's text ends on screen (an empty line: its start). */
function lineEnd(el: Element): { right: number; mid: number; bottom: number } {
  const r = document.createRange();
  r.selectNodeContents(el);
  const rects = [...r.getClientRects()].filter((x) => x.width > 0);
  const box = el.getBoundingClientRect();
  const lastRect = rects[rects.length - 1];
  if (!lastRect) return { right: box.left, mid: box.top + box.height / 2, bottom: box.bottom };
  return { right: lastRect.right, mid: (lastRect.top + lastRect.bottom) / 2, bottom: Math.max(lastRect.bottom, box.bottom) };
}

/**
 * Where the handwriting around the last stroke ends, in page units: its row, followed to the right over
 * whatever comes close enough (`room`) that the button would cover it.
 */
function inkEnd(strokes: Stroke[], room: number): { right: number; mid: number; bottom: number } | null {
  const boxes = strokes.map((s) => {
    const half = s.size / 2;
    let [l, t, r, b] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [x, y] of s.points) {
      l = Math.min(l, x - half);
      r = Math.max(r, x + half);
      t = Math.min(t, y - half);
      b = Math.max(b, y + half);
    }
    return { l, t, r, b };
  });
  const last = boxes[boxes.length - 1];
  if (!last) return null;
  const mid = (last.t + last.b) / 2;
  // the button's own height at least, so a dot or a dash still finds its row
  const top = Math.min(last.t, mid - room / 5);
  const bottom = Math.max(last.b, mid + room / 5);
  const row = boxes.filter((q) => q.b > top && q.t < bottom).sort((a, b) => a.l - b.l);
  let right = last.r;
  for (const q of row) if (q.l < right + room) right = Math.max(right, q.r);
  return { right, mid, bottom: Math.max(...row.filter((q) => q.l < right).map((q) => q.b)) };
}

/** How far right a line's first row of text reaches. */
function firstLineRight(el: Element): number {
  const r = document.createRange();
  r.selectNodeContents(el);
  const rects = [...r.getClientRects()].filter((x) => x.width > 0);
  if (!rects.length) return el.getBoundingClientRect().left;
  const row = rects.filter((x) => x.top < rects[0].bottom - 2);
  return Math.max(...row.map((x) => x.right));
}

const clock = () => Date.now();
const tapClock = () => performance.now();

const InkPath = memo(function InkPath({ s }: { s: Stroke }) {
  const d = useMemo(() => (s.sticker ? "" : strokePath(s.points, s)), [s]);
  if (s.sticker) {
    const [x, y] = s.points[0];
    return (
      <text x={x} y={y} fontSize={s.size} textAnchor="middle" dominantBaseline="central">
        {s.sticker}
      </text>
    );
  }
  return (
    <path d={d} fill={s.color} opacity={s.pencil ? 0.75 : undefined} filter={s.pencil ? PENCIL_FILTER : undefined} />
  );
});

/** Size of a stamped sticker, in page units (the page is 1000 wide). */
const STAMP_SIZE = 44;

/** Replace the page content; allowed to reorder other people's lines (load, save). */
function replaceContent(editor: Editor, entries: Entry[], me: string) {
  editor
    .chain()
    .command(({ tr }) => {
      tr.setMeta(ALLOW_FOREIGN, true).setMeta("addToHistory", false);
      return true;
    })
    .setContent(entriesToDoc(entries, me), { emitUpdate: false })
    .run();
}

/**
 * On tablets the text is only editable while it's being typed in. iPadOS Scribble takes pencil strokes
 * for itself anywhere near an editable field, before the page sees them, so otherwise nothing gets drawn.
 */
function focusView(editor: Editor) {
  if (!editor.isEditable) editor.setEditable(true, false);
  editor.view.focus();
}

/** The pencil is here to draw: put the typing (and the keyboard) away. */
function stopTyping(editor: Editor | null) {
  if (!editor?.isEditable || !getPad()) return;
  editor.view.dom.blur();
  editor.setEditable(false, false);
}

/** Focus right now (Tiptap's focus() waits a frame, and keys typed meanwhile are lost). */
function focusNow(editor: Editor, at: number | "end" | { from: number; to: number }) {
  const size = editor.state.doc.content.size;
  const sel =
    at === "end"
      ? TextSelection.atEnd(editor.state.doc)
      : typeof at === "number"
        ? TextSelection.create(editor.state.doc, Math.min(at, size))
        : TextSelection.create(editor.state.doc, Math.min(at.from, size), Math.min(at.to, size));
  editor.view.dispatch(editor.state.tr.setSelection(sel));
  focusView(editor);
}

function findLine(editor: Editor, id: string): { pos: number; node: PMNode } | null {
  let found: { pos: number; node: PMNode } | null = null;
  editor.state.doc.forEach((node, pos) => {
    if (node.attrs.id === id) found = { pos, node };
  });
  return found;
}

/**
 * The space-separated word under the point (x, y), or null when the point is on
 * blank space (between words, past the end of a line, an empty line).
 */
function wordAt(editor: Editor, pos: number, x: number, y: number): { from: number; to: number } | null {
  const { doc } = editor.state;
  const $p = doc.resolve(Math.min(pos, doc.content.size));
  const para = $p.parent;
  if (!para.isTextblock || para.content.size === 0) return null;
  const start = $p.start();
  const text = para.textBetween(0, para.content.size, "\n", " ");
  const isWord = (i: number) => i >= 0 && i < text.length && !/\s/.test(text[i]);
  let i = $p.parentOffset;
  if (!isWord(i)) i -= 1; // caret right after a word's last letter
  if (!isWord(i)) return null;
  let a = i;
  let b = i + 1;
  while (isWord(a - 1)) a--;
  while (isWord(b)) b++;
  const from = start + a;
  const to = start + b;
  // posAtCoords snaps to the nearest spot, so check the tap is really over the word.
  try {
    const l = editor.view.coordsAtPos(from, 1);
    const r = editor.view.coordsAtPos(to, -1);
    if (Math.abs(l.top - r.top) < 3 && (x < l.left - 4 || x > r.right + 4)) return null;
    if (y < Math.min(l.top, r.top) - 6 || y > Math.max(l.bottom, r.bottom) + 6) return null;
  } catch {
    return null;
  }
  return { from, to };
}

/** Marks a transaction that came from someone else (not sent back to the server). */
const REMOTE = "plannerRemote";

/**
 * Put one line that changed on the server into the open page, without disturbing
 * the caret: someone else's line takes the server's version; one of mine is only
 * replaced when I'm not typing in it (it came from another device of mine).
 */
function applyRemoteLine(
  editor: Editor,
  e: Entry,
  deleted: boolean,
  pos: number,
  me: string,
  posOf: (id: string) => number | null,
) {
  const { state } = editor;
  const line = findLine(editor, e.id);
  const tr = state.tr.setMeta(ALLOW_FOREIGN, true).setMeta(REMOTE, true).setMeta("addToHistory", false);
  const $head = state.selection.$head;
  const typingHere = line && editor.isFocused && $head.depth > 0 && $head.before() === line.pos;
  const node = () => state.schema.nodeFromJSON(entriesToDoc([e], me).content![0]);
  if (line) {
    if (typingHere && e.authorId === me) return;
    if (deleted) {
      if (state.doc.childCount === 1) tr.replaceWith(line.pos, line.pos + line.node.nodeSize, state.schema.nodes.paragraph.create({ id: newId(), authorId: me }));
      else tr.delete(line.pos, line.pos + line.node.nodeSize);
    } else {
      const fresh = node();
      if (fresh.eq(line.node)) return;
      tr.replaceWith(line.pos, line.pos + line.node.nodeSize, fresh);
    }
  } else {
    if (deleted) return;
    // before the first line the server puts after it; otherwise at the end
    let at = state.doc.content.size;
    state.doc.forEach((p, off) => {
      const pp = posOf(p.attrs.id);
      if (at === state.doc.content.size && pp !== null && pp > pos) at = off;
    });
    tr.insert(at, node());
  }
  editor.view.dispatch(tr);
}

/** Styles of the first character in a range. */
function rangeStyles(editor: Editor, from: number, to: number): { styles: StyleKey[]; sticker?: string } {
  let res: { styles: StyleKey[]; sticker?: string } | null = null;
  editor.state.doc.nodesBetween(from, to, (n) => {
    if (res) return false;
    if (!n.isText) return true;
    const m = n.marks.find((x) => x.type.name === "st");
    res = {
      styles: (m ? (m.attrs.styles as string).split(" ").filter(Boolean) : []) as StyleKey[],
      sticker: m?.attrs.sticker ?? undefined,
    };
    return false;
  });
  return res ?? { styles: [] };
}

export default function DayView() {
  const { date } = useParams<{ date: string }>();
  const valid = fromKey(date) !== null;
  const dateRef = useRef(date);

  const [loadedDate, setLoadedDate] = useState<string | null>(null);
  const ready = loadedDate === date;
  const meRef = useRef("");
  /** Which date's content is in the editor. Nothing is saved until the day has loaded. */
  const loadedRef = useRef<string | null>(null);
  const [me, setMe] = useState("");
  const entriesRef = useRef<Entry[]>([]);
  const strokesRef = useRef<Stroke[]>([]);
  const [strokes, setStrokes] = useState<Stroke[]>([]);

  const [dirty, setDirty] = useState(false);
  const dirtyRef = useRef(false);
  const [savedFlash, setSavedFlash] = useState(false);
  // Where the day comes from: the shared schedule when signed in, else this device.
  const acct = useAccount();
  const source =
    acct.status === "loading" ? "loading" : acct.status === "ready" && acct.calendarId ? acct.calendarId : "local";

  const [anns, setAnns] = useState<Anniversary[]>([]);
  const [annOpen, setAnnOpen] = useState(false);
  useEffect(() => {
    if (source !== "loading") loadAnniversaries().then(setAnns);
  }, [source]);
  // period schedules this day falls in (made on the month page)
  const [periods, setPeriods] = useState<Period[]>([]);
  useEffect(() => {
    if (source !== "loading") loadPeriods().then(setPeriods);
  }, [source]);
  // the day's shift mark (stamped on the month page)
  const [shifts, setShifts] = useState<Shifts>({});
  useEffect(() => {
    if (source !== "loading") loadShifts().then(setShifts);
  }, [source]);
  const shift = shiftOf(shifts[date]);

  // One photo per day, above the page. Kept with the day it was loaded for, so another day's never shows.
  const [photoOf, setPhotoOf] = useState<{ day: string; data: string | null } | null>(null);
  const photo = photoOf?.day === date ? photoOf.data : null;
  const [photoOpen, setPhotoOpen] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const photoInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (source === "loading") return;
    let alive = true;
    loadPhoto(date)
      .then((data) => alive && setPhotoOf({ day: date, data }))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [source, date]);
  const changeAnns = (list: Anniversary[]) => {
    setAnns(list);
    void saveAnniversaries(list);
  };
  /** a short message at the top of the page */
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimer = useRef(0);
  const say = useCallback((msg: string) => {
    setNotice(msg);
    window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(null), 3200);
  }, [setNotice]);
  const flashRef = useRef<Set<string>>(new Set());
  const [picker, setPicker] = useState<PickerTarget | null>(null);
  const pickerKind = picker?.kind ?? null;
  const hadPicker = useRef(false);
  useEffect(() => {
    if (pickerKind) tutorialEvent(`picker-${pickerKind}`);
    else if (hadPicker.current) tutorialEvent("picker-close");
    hadPicker.current = !!pickerKind;
  }, [pickerKind]);
  const [, setTick] = useState(0);

  const [current, setCurrentState] = useState<{ styles: StyleKey[]; sticker: string }>({ styles: [], sticker: "⭐" });
  const currentRef = useRef(current);
  const [penStyles, setPenStyles] = useState<StyleKey[]>([]);
  const [penSticker, setPenSticker] = useState("⭐");

  const [eraser, setEraser] = useState(false);
  /** the caret is on the page (타이핑 is lit) */
  const [typing, setTyping] = useState(false);
  const typedAt = useRef(-Infinity);
  const canDraw = useIsPad();
  const coaching = useTutorial().active;
  const [fingerDraw, setFingerDraw] = useState(false);
  // the stroke being drawn (see LiveInk): never in React state, so drawing doesn't re-render the page
  const liveCanvas = useRef<HTMLCanvasElement>(null);
  const liveInk = useRef<LiveInk | null>(null);
  /** the pencil is down: saving and placing 저장 wait, so they don't make the line stutter */
  const penDown = useRef(false);
  const [undoCount, setUndoCount] = useState(0);
  const history = useRef<Stroke[][]>([]);

  const pageRef = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const saveTimer = useRef<number | undefined>(undefined);

  // ---------- 저장 that follows the writing ----------
  // Shows a moment after you stop writing, at the right edge in a free spot by the line you wrote
  // (or right after your handwriting), never on top of words, the top bar, the toolbar or the keyboard.
  const [follow, setFollow] = useState<{ top: number | string; right: number } | null>(null);
  /** where 저장 was tapped, for a moment of "✓ 저장됨" there */
  const [savedAt, setSavedAt] = useState<{ top: number | string; right: number } | null>(null);
  // Computers save with ⌘/Ctrl+S, so the floating 저장 button is for touch screens only.
  const touch = useIsTouch();
  useVisibleArea();
  const followNow = useRef(follow);
  useEffect(() => {
    followNow.current = follow;
  });
  const lastWrite = useRef<"text" | "ink">("text");
  const followTimer = useRef(0);
  const followShownAt = useRef(0);
  const placeFollowRef = useRef<() => void>(() => {});
  const scheduleFollow = useCallback((what: "text" | "ink") => {
    lastWrite.current = what;
    setFollow(null);
    window.clearTimeout(followTimer.current);
    const place = () => {
      if (penDown.current) followTimer.current = window.setTimeout(place, FOLLOW_DELAY_MS);
      else placeFollowRef.current();
    };
    followTimer.current = window.setTimeout(place, what === "ink" ? FOLLOW_INK_DELAY_MS : FOLLOW_DELAY_MS);
  }, []);
  const [pageSize, setPageSize] = useState({ w: 1000, h: 1300 });

  // ---------- persistence ----------
  const persistNow = useCallback(async (sortIt: boolean) => {
    window.clearTimeout(saveTimer.current);
    if (loadedRef.current !== dateRef.current) return;
    const entries = sortIt
      ? sortKeepingFixes(entriesRef.current.map(trimEntry).filter((e) => e.text))
      : entriesRef.current;
    try {
      await saveDay(dateRef.current, { entries, strokes: strokesRef.current, updatedAt: clock() });
    } catch (e) {
      say(`서버에 저장하지 못했어요. 인터넷 연결을 확인해 주세요. (${errText(e)})`);
    }
  }, [say]);

  const persistSoon = useCallback(() => {
    window.clearTimeout(saveTimer.current);
    const run = () => {
      if (penDown.current) saveTimer.current = window.setTimeout(run, SAVE_DELAY_MS);
      else void persistNow(false);
    };
    saveTimer.current = window.setTimeout(run, SAVE_DELAY_MS);
  }, [persistNow]);

  // ---------- editor ----------
  const [ctx] = useState<PlannerContext>(() => ({
    me: () => meRef.current,
    myName: () => myName() ?? "",
    showNames: isShared,
    memberName,
    current: () => currentRef.current,
    flashIds: () => flashRef.current,
  }));

  // The line being typed never hides under the top bar (and the tutorial's line below it).
  const showCaret = (ed: Editor) => {
    if (!keyboardUp() || !ed.view.hasFocus()) return;
    const top = ed.view.coordsAtPos(ed.state.selection.head).top;
    const edge = (topRef.current?.getBoundingClientRect().bottom ?? 0) + 40;
    if (top < edge && window.scrollY > 0) window.scrollBy(0, top - edge);
  };

  const editor = useEditor({
    extensions: plannerExtensions(ctx),
    immediatelyRender: false,
    shouldRerenderOnTransaction: false,
    editorProps: {
      attributes: { class: css.editor, spellcheck: "false", autocapitalize: "off", autocorrect: "off" },
    },
    onUpdate: ({ editor: ed, transaction }) => {
      if (loadedRef.current !== dateRef.current) return;
      entriesRef.current = docToEntries(ed.state.doc);
      if (transaction.getMeta(REMOTE)) return; // someone else's change: nothing to send back
      if (!transaction.getMeta(ALLOW_FOREIGN)) {
        typedAt.current = performance.now();
        dirtyRef.current = true;
        setDirty(true);
        scheduleFollow("text");
      }
      persistSoon();
    },
    onTransaction: () => setTick((t) => t + 1),
    // moving the caret to another line with unsaved changes: 저장 moves along
    onSelectionUpdate: ({ editor: ed }) => {
      if (dirtyRef.current) scheduleFollow("text");
      showCaret(ed);
    },
    // Done typing: see focusView. A moment later, so the last typed letters are read first;
    // still the active element (another app in front) means the typing goes on.
    onBlur: ({ editor: ed }) => {
      window.setTimeout(() => {
        if (ed.isDestroyed || document.activeElement === ed.view.dom) return;
        setTyping(false);
        if (getPad()) ed.setEditable(false, false);
      });
    },
    onFocus: () => {
      typedAt.current = performance.now();
      setTyping(true);
    },
  });
  useEffect(() => {
    if (editor && canDraw && document.activeElement !== editor.view.dom) editor.setEditable(false, false);
  }, [editor, canDraw]);

  const placeFollow = useCallback(() => {
    const page = pageRef.current;
    if (!page || !editor || editor.isDestroyed || !dirtyRef.current) return setFollow(null);
    // moved, not new: a tap on it still counts right away
    if (!followNow.current) followShownAt.current = performance.now();
    const vv = window.visualViewport;
    const visibleBottom = vv ? vv.offsetTop + vv.height : window.innerHeight;
    // Phones: always in the bottom-right corner of what shows (above the keyboard when it is open).
    if (getPhone()) {
      // (in CSS, so it stays there by itself while the keyboard comes and goes: lib/viewport.ts)
      setFollow((old) => old ?? { top: `calc(var(--vv-end, 100dvh) - ${20 + FOLLOW_H}px)`, right: 16 });
      return;
    }
    const pr = page.getBoundingClientRect();
    const edge = pr.right - 10; // the button's right edge
    let top: number;
    let left = edge - FOLLOW_W;
    const k = pr.width / 1000;
    const ink = lastWrite.current === "ink" ? inkEnd(strokesRef.current, (FOLLOW_GAP + FOLLOW_W + 8) / k) : null;
    if (ink) {
      // right after the handwriting (and any typed words there); no room left in the row → under its end
      top = pr.top + ink.mid * k - FOLLOW_H / 2;
      let end = pr.left + ink.right * k;
      for (const el of editor.view.dom.children) {
        const box = el.getBoundingClientRect();
        if (el.textContent && box.bottom > top && box.top < top + FOLLOW_H) end = Math.max(end, lineEnd(el).right);
      }
      if (end + FOLLOW_GAP + FOLLOW_W <= edge) left = end + FOLLOW_GAP;
      else {
        top = pr.top + ink.bottom * k + 8;
        left = Math.max(pr.left + 8, Math.min(pr.left + ink.right * k, edge) - FOLLOW_W);
      }
    } else {
      // A free spot by the line being written, so it never covers words:
      // the end of this line → the line below, if that one is short → under the last line.
      const fits = (right: number) => right + FOLLOW_GAP + FOLLOW_W <= edge;
      let line: Element | null = null;
      try {
        const at = editor.view.domAtPos(editor.state.selection.head).node;
        line = (at.nodeType === 1 ? (at as Element) : at.parentElement)?.closest(".ProseMirror > *") ?? null;
      } catch {
        line = null;
      }
      if (!line) return setFollow(null);
      const end = lineEnd(line);
      const next = line.nextElementSibling;
      if (fits(end.right)) top = end.mid - FOLLOW_H / 2;
      else if (!next || fits(firstLineRight(next))) top = end.bottom + 6;
      else {
        const lastLine = line.parentElement!.lastElementChild!;
        const tail = lineEnd(lastLine);
        top = fits(tail.right) ? tail.mid - FOLLOW_H / 2 : tail.bottom + 6;
      }
    }
    const viewTop = (topRef.current?.getBoundingClientRect().bottom ?? 0) + 8;
    const viewBottom = visibleBottom - 76; // above the toolbar / keyboard
    setFollow({
      top: Math.round(Math.min(Math.max(top, viewTop), viewBottom - FOLLOW_H)),
      right: Math.round(window.innerWidth - left - FOLLOW_W),
    });
  }, [editor]);
  useEffect(() => {
    placeFollowRef.current = placeFollow;
  }, [placeFollow]);

  // Keep it in place while the page scrolls or the keyboard opens.
  const followOn = !!follow;
  useEffect(() => {
    if (!followOn) return;
    let raf = 0;
    const again = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => placeFollowRef.current());
    };
    window.addEventListener("scroll", again, { passive: true });
    window.addEventListener("resize", again);
    window.visualViewport?.addEventListener("resize", again);
    window.visualViewport?.addEventListener("scroll", again);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", again);
      window.removeEventListener("resize", again);
      window.visualViewport?.removeEventListener("resize", again);
      window.visualViewport?.removeEventListener("scroll", again);
    };
  }, [followOn]);

  // Once saved it is hidden (it only shows while `dirty`); a new edit places it again.
  useEffect(() => () => window.clearTimeout(followTimer.current), []);

  const refresh = useCallback(() => {
    if (editor && !editor.isDestroyed) editor.view.dispatch(editor.state.tr.setMeta(REFRESH, true));
  }, [editor]);

  // Name tags appear (or go) when the schedule becomes shared, or the name changes.
  const shared = useIsShared();
  const myNameNow = useMyName();
  useEffect(() => {
    refresh();
  }, [shared, myNameNow, refresh]);

  const setCurrent = (styles: StyleKey[], sticker: string) => {
    currentRef.current = { styles, sticker };
    setCurrentState({ styles, sticker });
    refresh();
  };

  // Load the day once the editor exists (and again if the source changes).
  useEffect(() => {
    if (!editor || !valid || source === "loading") return;
    let alive = true;
    dateRef.current = date;
    loadedRef.current = null;
    history.current = [];
    loadDay(date).then((d) => {
      if (!alive || editor.isDestroyed) return;
      meRef.current = myId();
      setMe(meRef.current);
      entriesRef.current = d.entries;
      strokesRef.current = d.strokes;
      replaceContent(editor, d.entries, meRef.current);
      loadedRef.current = date;
      setStrokes(d.strokes);
      setLoadedDate(date);
      dirtyRef.current = false;
      setDirty(false);
      setUndoCount(0);
      // Desktop: caret on the page right away, unless the user already clicked somewhere.
      // (Not on a tablet with a trackpad: the pencil comes first there, and typing focuses anyway.)
      if (
        !getPad() &&
        window.matchMedia("(hover: hover) and (pointer: fine)").matches &&
        (!document.activeElement || document.activeElement === document.body)
      ) {
        focusNow(editor, "end");
      }
    });
    return () => {
      alive = false;
    };
  }, [editor, date, valid, source]);

  // Live: lines and handwriting others add, change or remove show up right away.
  useEffect(() => {
    if (!editor || source === "loading" || source === "local") return;
    return watchCalendar(source, (c: RemoteChange) => {
      if (c.kind === "anniversary") return void loadAnniversaries().then(setAnns);
      if (c.kind === "period") return void loadPeriods().then(setPeriods);
      if (c.kind === "shift") return void loadShifts().then(setShifts);
      if (c.kind === "photo") {
        if (c.day === dateRef.current) void loadPhoto(c.day).then((data) => setPhotoOf({ day: c.day, data }));
        return;
      }
      if (c.kind === "members" || c.kind === "reconnected") return;
      if (c.day !== dateRef.current || loadedRef.current !== dateRef.current) return;
      if (c.kind === "stroke") {
        const has = strokesRef.current.some((x) => x.id === c.stroke.id);
        const next = c.deleted
          ? strokesRef.current.filter((x) => x.id !== c.stroke.id)
          : has
            ? strokesRef.current
            : [...strokesRef.current, c.stroke];
        if (next !== strokesRef.current) {
          strokesRef.current = next;
          setStrokes(next);
        }
        return;
      }
      applyRemoteLine(editor, c.entry, c.deleted, c.pos, meRef.current, (id) => knownPos(source, c.day, id));
    });
  }, [editor, source]);

  // Leaving the page (another day, the month, closing the tab) counts as "저장".
  useEffect(() => {
    const flush = () => void persistNow(dirtyRef.current);
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [date, persistNow]);

  const save = useCallback(() => {
    if (!editor) return;
    // Striking out someone else's line counts as correcting it: the fix must be written first.
    const fix = missingFix(editor.state.doc);
    if (fix) {
      const next = editor.state.doc.resolve(Math.min(fix.after + 1, editor.state.doc.content.size)).parent;
      if (fix.after < editor.state.doc.content.size && next.content.size === 0 && !isForeign(next, meRef.current)) {
        focusNow(editor, fix.after + 1);
      } else {
        const tr = editor.state.tr.insert(
          fix.after,
          editor.state.schema.nodes.paragraph.create({ id: newId(), authorId: meRef.current, createdAt: clock() }),
        );
        tr.setSelection(TextSelection.create(tr.doc, fix.after + 1));
        editor.view.dispatch(tr);
        focusView(editor);
      }
      say("취소선 그은 줄 바로 아래에 정정 내용을 먼저 써 주세요.");
      return;
    }
    setNotice(null);
    const all = docToEntries(editor.state.doc);
    const before = all.filter((e) => e.text.trim()).map((e) => e.id);
    const tidy = sortKeepingFixes(all.map(trimEntry).filter((e) => e.text));
    flashRef.current = new Set(tidy.filter((e, i) => before[i] !== e.id).map((e) => e.id));
    entriesRef.current = tidy;
    replaceContent(editor, tidy, meRef.current);
    void persistNow(false);
    dirtyRef.current = false;
    setDirty(false);
    editor.commands.blur();
    setSavedFlash(true);
    if (tidy.length) tutorialEvent("wrote");
    tutorialEvent("saved");
    window.setTimeout(() => {
      setSavedFlash(false);
      flashRef.current = new Set();
      refresh();
    }, 1200);
  }, [editor, persistNow, refresh, say, setNotice]);

  // ⌘/Ctrl+S saves; a physical keyboard "just types" even when nothing is focused.
  const typedSinceTap = useRef(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      typedSinceTap.current = true; // typing between two taps means it wasn't a double tap
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (followNow.current) setSavedAt(followNow.current); // "✓ 저장됨" where the writing is
        save();
        return;
      }
      const a = document.activeElement as HTMLElement | null;
      if (a && (a.isContentEditable || a.tagName === "INPUT" || a.tagName === "TEXTAREA")) return;
      // (229: a Korean keyboard, already putting a letter together)
      if (e.metaKey || e.ctrlKey || e.altKey || (e.key.length !== 1 && e.keyCode !== 229)) return;
      if (editor) focusNow(editor, "end");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [save, editor]);

  // ---------- double tap → style picker ----------
  // The selection is captured when the finger goes down, because a tap collapses it.
  const downSel = useRef<{ from: number; to: number } | null>(null);
  const downAt = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lastPointer = useRef<string>("mouse");
  const lastTap = useRef<{ t: number; x: number; y: number; sel: { from: number; to: number } | null } | null>(
    null,
  );

  const openPickerFor = (sel: { from: number; to: number }) => {
    if (!editor) return;
    const foreign = touchesForeign(editor.state, sel.from, sel.to, meRef.current);
    if (foreign) {
      setPicker({ kind: "locked", id: foreign.attrs.id });
    } else if (sel.from !== sel.to) {
      editor.commands.setTextSelection(sel);
      setPicker({ kind: "range", from: sel.from, to: sel.to });
    } else {
      setPicker({ kind: "current", at: sel.from });
    }
    editor.commands.blur();
  };

  const onPageClick = (e: React.MouseEvent) => {
    if ((canDraw && (lastPointer.current === "pen" || fingerDraw)) || !editor) return;
    if ((e.target as HTMLElement).closest("[data-ui]")) return;
    // The end of a mouse drag (selecting text) also fires a click; that's not a tap.
    if (Math.hypot(e.clientX - downAt.current.x, e.clientY - downAt.current.y) > 8) {
      lastTap.current = null;
      return;
    }
    const now = tapClock();
    // fingers: two taps are told by their touches (touchTap), not by clicks
    const prev = typedSinceTap.current || lastPointer.current === "touch" ? null : lastTap.current;
    if (lastPointer.current !== "touch") typedSinceTap.current = false;
    if (prev && now - prev.t < DOUBLE_TAP_MS && Math.hypot(e.clientX - prev.x, e.clientY - prev.y) < 40) {
      lastTap.current = null;
      // Double tap on dragged text → restyle exactly that selection;
      // on a word → restyle just that word (space-separated);
      // on blank space → choose the style for what you type next.
      const hit = editor.view.posAtCoords({ left: prev.x, top: prev.y })?.pos;
      const s = prev.sel;
      if (s && s.from !== s.to && (hit === undefined || (hit >= s.from && hit <= s.to))) openPickerFor(s);
      else {
        const at = hit ?? editor.state.selection.from;
        openPickerFor(wordAt(editor, at, prev.x, prev.y) ?? { from: at, to: at });
      }
      return;
    }
    lastTap.current = { t: now, x: e.clientX, y: e.clientY, sel: downSel.current };
    // Tapping the blank page below the text keeps writing at the end.
    if (!(e.target as HTMLElement).closest(".ProseMirror")) focusNow(editor, "end");
    // Not editable until this tap (tablets): in case the browser didn't put the caret there itself.
    else if (!editor.isEditable || !editor.view.hasFocus()) focusNow(editor, editor.view.posAtCoords({ left: e.clientX, top: e.clientY })?.pos ?? "end");
  };

  // Two taps of a finger. Told from the touches themselves: phones keep clicks to themselves around selected
  // text, and the keyboard opening after the first tap moves the words from under the second. So what is meant
  // (the dragged text, the word, or the blank spot) is settled at the first tap.
  const lostSel = useRef<{ from: number; to: number; doc: PMNode; until: number } | null>(null);
  const touchDown = useRef<{
    t: number;
    x: number;
    y: number;
    moved: boolean;
    sel: { from: number; to: number } | null;
    /** the second of two taps: what the first one was on */
    second: { from: number; to: number } | null;
  } | null>(null);
  const firstTap = useRef<{
    t: number;
    x: number;
    y: number;
    pick: { from: number; to: number };
    /** what was selected already */
    had: { from: number; to: number } | null;
  } | null>(null);

  /** the text selected on the page right now, as the browser shows it */
  const shownSelection = (): { from: number; to: number } | null => {
    if (!editor || editor.isDestroyed) return null;
    const s = window.getSelection();
    const dom = editor.view.dom;
    if (!s || s.isCollapsed || !s.anchorNode || !s.focusNode) return null;
    if (!dom.contains(s.anchorNode) || !dom.contains(s.focusNode)) return null;
    try {
      const a = editor.view.posAtDOM(s.anchorNode, s.anchorOffset);
      const b = editor.view.posAtDOM(s.focusNode, s.focusOffset);
      return a === b ? null : { from: Math.min(a, b), to: Math.max(a, b) };
    } catch {
      return null;
    }
  };

  /** on the selected text, give or take a fingertip */
  const onSelection = (sel: { from: number; to: number }, x: number, y: number) => {
    if (!editor) return false;
    try {
      const a = editor.view.domAtPos(sel.from);
      const b = editor.view.domAtPos(sel.to);
      const r = document.createRange();
      r.setStart(a.node, a.offset);
      r.setEnd(b.node, b.offset);
      return [...r.getClientRects()].some(
        (q) => x > q.left - 16 && x < q.right + 16 && y > q.top - 12 && y < q.bottom + 12,
      );
    } catch {
      return false;
    }
  };

  const touchStart = (ev: TouchEvent) => {
    const t = ev.touches[0];
    if (!editor || ev.touches.length !== 1 || (canDraw && (fingerDraw || isStylus(t)))) {
      touchDown.current = firstTap.current = null;
      return;
    }
    const lost = lostSel.current;
    const kept = lost && lost.doc === editor.state.doc && tapClock() < lost.until ? lost : null;
    const sel = shownSelection() ?? (kept && { from: kept.from, to: kept.to });
    const now = tapClock();
    const [x, y] = [t.clientX, t.clientY];
    const first = typedSinceTap.current ? null : firstTap.current;
    const second =
      first && now - first.t < TOUCH_DOUBLE_TAP_MS && Math.hypot(x - first.x, y - first.y) < TOUCH_SLOP
        ? first.pick
        : null;
    // Settled as the finger lands: on a word, phones would take a second tap for selecting it, and never say it ended.
    if (second && ev.cancelable) ev.preventDefault();
    touchDown.current = { t: now, x, y, moved: false, sel, second };
  };

  const touchMove = (ev: TouchEvent) => {
    const down = touchDown.current;
    const t = ev.touches[0];
    if (down && t && Math.hypot(t.clientX - down.x, t.clientY - down.y) > 12) down.moved = true;
  };

  /** The phone selected a word by itself (its own double tap): that's our double tap too. */
  const wordTaken = () => {
    const first = firstTap.current;
    const down = touchDown.current;
    if (!first || first.pick.from === first.pick.to || typedSinceTap.current) return;
    if (tapClock() - first.t > TOUCH_DOUBLE_TAP_MS + 300) return;
    if (down && (down.moved || tapClock() - down.t > 350)) return; // holding to select
    const s = shownSelection();
    if (!s || s.from >= first.pick.to || s.to <= first.pick.from) return;
    if (first.had?.from === s.from && first.had.to === s.to) return; // it was selected before the tap
    firstTap.current = touchDown.current = null;
    openPickerFor(first.pick);
  };

  const touchEnd = (ev: TouchEvent) => {
    const down = touchDown.current;
    touchDown.current = null;
    const t = ev.changedTouches[0];
    if (!editor || !down || ev.touches.length) return;
    const now = tapClock();
    const { x, y } = down;
    // (a tap the phone took over ends as a touchcancel, and counts just the same)
    if (now - down.t > 350 || down.moved || (t && Math.hypot(t.clientX - x, t.clientY - y) > 12)) {
      firstTap.current = null; // held or dragged
      return;
    }
    typedSinceTap.current = false;
    if (down.second) {
      firstTap.current = null;
      if (ev.cancelable) ev.preventDefault(); // no click, and no selecting a word on top of this
      openPickerFor(down.second);
      return;
    }
    const at = editor.view.posAtCoords({ left: x, top: y })?.pos ?? editor.state.selection.from;
    const pick =
      down.sel && onSelection(down.sel, x, y) ? down.sel : (wordAt(editor, at, x, y) ?? { from: at, to: at });
    firstTap.current = { t: now, x, y, pick, had: down.sel };
    // Tablets: editable before the tap turns into a click, so the browser opens the keyboard by itself.
    if (!editor.isEditable) {
      editor.setEditable(true, false);
      window.setTimeout(() => {
        if (!editor.isDestroyed && getPad() && !editor.view.hasFocus()) editor.setEditable(false, false);
      }, 700);
    }
  };
  const touchTap = useRef({ start: touchStart, move: touchMove, end: touchEnd, word: wordTaken });
  useEffect(() => {
    touchTap.current = { start: touchStart, move: touchMove, end: touchEnd, word: wordTaken };
  });

  // Remember a dragged selection for a moment after it goes: the first tap on it takes it away.
  useEffect(() => {
    if (!editor) return;
    const onChange = () => {
      const s = shownSelection();
      if (s) lostSel.current = { ...s, doc: editor.state.doc, until: Infinity };
      else if (lostSel.current?.until === Infinity) lostSel.current.until = tapClock() + LOST_SELECTION_MS;
      if (s) touchTap.current.word();
      else if (firstTap.current) firstTap.current.had = null;
    };
    document.addEventListener("selectionchange", onChange);
    return () => document.removeEventListener("selectionchange", onChange);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- shownSelection only reads the editor
  }, [editor]);

  const closePicker = () => {
    const p = picker;
    setPicker(null);
    if (!editor || !p) return;
    if (p.kind === "range") focusNow(editor, { from: p.from, to: p.to });
    else if (p.kind === "current") focusNow(editor, p.at);
  };

  /** Strike through every line in [from, to] (anyone may do this, on any line). */
  const setStrike = (from: number, to: number, struck: boolean) => {
    if (!editor) return;
    const { state } = editor;
    const tr = state.tr;
    const touched = new Set<number>();
    state.doc.nodesBetween(from, Math.max(from, to), (node, pos) => {
      if (node.type.name !== "paragraph") return true;
      touched.add(pos);
      return false;
    });
    const $p = state.doc.resolve(from);
    if ($p.depth > 0) touched.add($p.before());
    let corrected: string | null = null;
    for (const pos of touched) {
      const node = state.doc.nodeAt(pos);
      if (!node) continue;
      tr.setNodeMarkup(pos, undefined, { ...node.attrs, struck, struckBy: struck ? meRef.current : null });
      if (struck && isForeign(node, meRef.current)) corrected = node.attrs.id;
    }
    editor.view.dispatch(tr);
    // Someone else's line: striking it means it's being corrected, so the correction
    // goes right below it — open that line now.
    if (corrected) {
      const line = findLine(editor, corrected);
      const end = line ? line.pos + line.node.nodeSize : 0;
      const next = line && end < editor.state.doc.content.size ? editor.state.doc.resolve(end + 1).parent : null;
      if (line && next && next.content.size === 0 && !isForeign(next, meRef.current)) {
        setPicker(null);
        focusNow(editor, line.pos + line.node.nodeSize + 1);
      } else addLineBelow(corrected);
      say("취소선은 수정으로 쳐요. 바로 아래 줄에 정정 내용을 써 주세요.");
    }
  };

  const restyleRange = (from: number, to: number, styles: StyleKey[], sticker: string) => {
    if (!editor) return;
    const { state } = editor;
    const tr = state.tr.removeMark(from, to, state.schema.marks.st);
    for (const m of styleMarkFor(state, styles, sticker)) tr.addMark(from, to, m);
    editor.view.dispatch(tr);
  };

  const addLineBelow = (id: string) => {
    if (!editor) return;
    const line = findLine(editor, id);
    if (!line) return;
    const at = line.pos + line.node.nodeSize;
    const tr = editor.state.tr.insert(
      at,
      editor.state.schema.nodes.paragraph.create({ id: newId(), authorId: meRef.current, createdAt: clock() }),
    );
    tr.setSelection(TextSelection.create(tr.doc, at + 1));
    editor.view.dispatch(tr);
    setPicker(null);
    focusView(editor);
  };

  // ---------- handwriting ----------
  const drawing = useRef<{
    id: number;
    pts: InkPoint[];
    /** when each point was drawn, in ms */
    times: number[];
    pen: boolean;
    erase: boolean;
    erased: boolean;
    /** where and when the stroke began, to tell a tap from a line */
    x: number;
    y: number;
    t: number;
  } | null>(null);
  // A quick tap while drawing; two in a row open the pen picker.
  const lastInkTap = useRef<{ t: number; x: number; y: number; strokeId: string | null } | null>(null);
  const pen = penFor(penStyles);

  const setInk = (next: Stroke[]) => {
    if (next.length > strokesRef.current.length) tutorialEvent("ink");
    strokesRef.current = next;
    setStrokes(next);
    // Handwriting is kept as it's drawn, but 저장 lights up for it just like for typing.
    dirtyRef.current = true;
    setDirty(true);
    scheduleFollow("ink");
    persistSoon();
  };

  const pushHistory = () => {
    history.current.push(strokesRef.current);
    if (history.current.length > 100) history.current.shift();
    setUndoCount(history.current.length);
  };

  const undo = () => {
    const snap = history.current.pop();
    setUndoCount(history.current.length);
    if (snap) setInk(snap);
  };

  const toPage = (
    e: { clientX: number; clientY: number },
    r = pageRef.current!.getBoundingClientRect(),
  ): [number, number] => {
    const k = 1000 / r.width;
    return [(e.clientX - r.left) * k, (e.clientY - r.top) * k];
  };

  const eraseAt = (x: number, y: number) => {
    if (!strokesRef.current.some((s) => hitsStroke(s, x, y, ERASER_RADIUS))) return;
    drawing.current!.erased = true;
    setInk(strokesRef.current.filter((s) => !hitsStroke(s, x, y, ERASER_RADIUS)));
  };

  const onPointerDownCapture = (e: React.PointerEvent) => {
    lastPointer.current = e.pointerType;
    downAt.current = { x: e.clientX, y: e.clientY };
    if (editor) downSel.current = { from: editor.state.selection.from, to: editor.state.selection.to };
    const isPen = e.pointerType === "pen";
    if (!canDraw || (!isPen && !fingerDraw)) {
      // a mouse or trackpad selects by dragging, so the text has to be editable from the start
      if (e.pointerType === "mouse" && editor && !editor.isEditable) editor.setEditable(true, false);
      return;
    }
    if (e.button !== 0 && e.button !== -1) return;
    stopTyping(editor);
    // Drawing: keep the editor from moving the caret or selecting text.
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const [x, y] = toPage(e);
    penDown.current = true;
    drawing.current = {
      id: e.pointerId,
      pts: [[x, y, isPen ? e.pressure || 0.5 : 0.5]],
      times: [e.timeStamp],
      pen: isPen,
      erase: eraser,
      erased: false,
      x: e.clientX,
      y: e.clientY,
      t: tapClock(),
    };
    if (eraser) {
      pushHistory();
      eraseAt(x, y);
    } else {
      liveInk.current?.begin(drawing.current.pts, drawing.current.times, isPen, pen);
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const cur = drawing.current;
    // a pencil hovering over the page (newer iPads) is about to draw
    if (!cur && e.pointerType === "pen" && performance.now() - typedAt.current > HOVER_WAIT_MS) stopTyping(editor);
    if (!cur || cur.id !== e.pointerId) return;
    const events = e.nativeEvent.getCoalescedEvents?.() ?? [];
    const box = pageRef.current!.getBoundingClientRect();
    for (const ev of events.length ? events : [e.nativeEvent]) {
      const [x, y] = toPage(ev, box);
      if (cur.erase) eraseAt(x, y);
      else {
        // The pencil's pressure trembles (and is 0 now and then): eased, or the line's edges come out rough.
        const was = cur.pts[cur.pts.length - 1][2];
        cur.pts.push([x, y, cur.pen ? was + ((ev.pressure || was) - was) * PRESSURE_EASE : 0.5]);
        cur.times.push(ev.timeStamp);
      }
    }
    if (!cur.erase) liveInk.current?.draw();
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const cur = drawing.current;
    if (!cur || cur.id !== e.pointerId) return;
    drawing.current = null;
    penDown.current = false;
    const now = tapClock();
    const isTap = now - cur.t < 300 && Math.hypot(e.clientX - cur.x, e.clientY - cur.y) < 10;
    const prevTap = lastInkTap.current;
    lastInkTap.current = null;
    if (
      isTap &&
      prevTap &&
      now - prevTap.t < DOUBLE_TAP_MS &&
      Math.hypot(e.clientX - prevTap.x, e.clientY - prevTap.y) < 40
    ) {
      // Double tap → choose the pen. The first tap's dot (or sticker) is taken back.
      liveInk.current?.clear();
      if (cur.erase && !cur.erased) {
        history.current.pop();
        setUndoCount(history.current.length);
      }
      if (prevTap.strokeId && strokesRef.current.some((s) => s.id === prevTap.strokeId)) {
        history.current.pop();
        setUndoCount(history.current.length);
        setInk(strokesRef.current.filter((s) => s.id !== prevTap.strokeId));
      }
      setEraser(false);
      setPicker({ kind: "pen" });
      return;
    }
    if (cur.erase) {
      if (isTap) lastInkTap.current = { t: now, x: e.clientX, y: e.clientY, strokeId: null };
      if (!cur.erased) {
        history.current.pop();
        setUndoCount(history.current.length);
      }
      return;
    }
    const stroke: Stroke =
      isTap && penStyles.includes("sticker")
        ? { id: newId(), points: [cur.pts[0]], color: "#000", size: STAMP_SIZE, sticker: penSticker }
        : { id: newId(), points: cur.pts, pen: cur.pen, ...pen };
    pushHistory();
    setInk([...strokesRef.current, stroke]);
    if (isTap) lastInkTap.current = { t: now, x: e.clientX, y: e.clientY, strokeId: stroke.id };
  };

  // The finished stroke is in the <svg> now: off the canvas with it.
  useLayoutEffect(() => {
    if (!penDown.current) liveInk.current?.settle();
  }, [strokes]);

  // iOS Safari scrolls on stylus drags unless the touch itself is cancelled.
  const fingerDrawRef = useRef(fingerDraw);
  useEffect(() => {
    fingerDrawRef.current = fingerDraw;
  }, [fingerDraw]);
  useEffect(() => {
    const el = pageRef.current;
    if (!el) return;
    const ink = liveCanvas.current ? new LiveInk(liveCanvas.current, el) : null;
    liveInk.current = ink;
    const block = (ev: TouchEvent) => {
      const stylus = Array.from(ev.touches).some(isStylus);
      if (stylus || fingerDrawRef.current) ev.preventDefault();
    };
    el.addEventListener("touchstart", block, { passive: false });
    el.addEventListener("touchmove", block, { passive: false });
    const tapStart = (ev: TouchEvent) => touchTap.current.start(ev);
    const tapEnd = (ev: TouchEvent) => touchTap.current.end(ev);
    const tapMove = (ev: TouchEvent) => touchTap.current.move(ev);
    el.addEventListener("touchstart", tapStart, { passive: false });
    el.addEventListener("touchmove", tapMove, { passive: true });
    el.addEventListener("touchend", tapEnd, { passive: false });
    el.addEventListener("touchcancel", tapEnd);
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 0) setPageSize({ w: width, h: height });
      // sized ahead, so the first stroke doesn't wait for it
      if (width > 0 && getPad() && !penDown.current) ink?.fit();
    });
    ro.observe(el);
    return () => {
      el.removeEventListener("touchstart", block);
      el.removeEventListener("touchmove", block);
      el.removeEventListener("touchstart", tapStart);
      el.removeEventListener("touchmove", tapMove);
      el.removeEventListener("touchend", tapEnd);
      el.removeEventListener("touchcancel", tapEnd);
      ro.disconnect();
      ink?.clear();
      liveInk.current = null;
    };
  }, []);

  // ---------- finger gestures ----------
  // Up or left: the next day; down or right: the day before. Pinching in: out to the month.
  const router = useRouter();
  useNavGestures({
    disabled: () => !valid || fingerDrawRef.current || drawing.current !== null,
    onSwipe: (dir) => {
      tutorialEvent("swipe-day");
      router.push(`/day/${addDays(date, dir === "up" || dir === "left" ? 1 : -1)}`);
    },
    onPinchIn: () => router.push(`/?m=${date.slice(0, 7)}`),
  });

  const inkBottom = useMemo(() => {
    let max = 0;
    for (const s of strokes) for (const p of s.points) if (p[1] > max) max = p[1];
    return max;
  }, [strokes]);
  const minPageHeight = (inkBottom / 1000) * pageSize.w + 160;

  if (!valid) {
    return (
      <main className={css.empty}>
        <p>날짜를 찾을 수 없어요.</p>
        <Link href="/">달력으로</Link>
      </main>
    );
  }

  const month = date.slice(0, 7);
  const viewH = (pageSize.h * 1000) / pageSize.w;
  const highlighters = strokes.filter((s) => s.highlighter);
  const inks = strokes.filter((s) => !s.highlighter);

  // What the toolbar style chip would change right now.
  const sel = editor && ready ? editor.state.selection : null;
  const selForeign = sel && editor ? touchesForeign(editor.state, sel.from, sel.to, me) : null;
  const chipRange = sel && !sel.empty && !selForeign ? { from: sel.from, to: sel.to } : null;
  const chipStyles = chipRange && editor ? rangeStyles(editor, chipRange.from, chipRange.to).styles : current.styles;

  const strikeAt = (pos: number) => {
    if (!editor) return false;
    const $p = editor.state.doc.resolve(Math.min(pos, editor.state.doc.content.size));
    return !!$p.parent.attrs.struck;
  };

  const lockedLine = picker?.kind === "locked" && editor ? findLine(editor, picker.id) : null;
  const rangeInfo = picker?.kind === "range" && editor ? rangeStyles(editor, picker.from, picker.to) : null;

  // 사진: pick one (it replaces the day's photo), or take it off
  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    setPhotoBusy(true);
    try {
      const data = await shrinkPhoto(file);
      setPhotoOf({ day: date, data });
      await savePhoto(date, data);
    } catch (err) {
      say(`사진을 넣지 못했어요. ${errText(err)}`);
    } finally {
      setPhotoBusy(false);
    }
  };
  const removePhoto = async () => {
    setPhotoOpen(false);
    setPhotoOf({ day: date, data: null });
    try {
      await savePhoto(date, null);
    } catch (err) {
      say(`사진을 지우지 못했어요. ${errText(err)}`);
    }
  };

  return (
    <main className={css.wrap}>
      {/* The header and the anniversary row stay on top while the page scrolls. */}
      <div className={css.top} ref={topRef}>
        <header className={css.header}>
          <Link className={css.back} href={`/?m=${month}&w=${date}`} data-tut="back">
            ‹ {Number(month.slice(5))}월
          </Link>
          <div className={css.titleBox}>
            <Link className={css.dayNav} href={`/day/${addDays(date, -1)}`} aria-label="전날">
              ‹
            </Link>
            <h1 className={css.title}>{dayTitle(date)}</h1>
            <Link className={css.dayNav} href={`/day/${addDays(date, 1)}`} aria-label="다음날">
              ›
            </Link>
          </div>
          <button type="button" className={css.annAdd} onClick={() => setAnnOpen(true)} data-ui>
            🎉 기념일
          </button>
        </header>

        {(shift || holidayName(date) || anniversariesOn(anns, date).length > 0 || periodsOn(periods, date).length > 0) && (
          <div className={css.dayInfo} data-ui>
            {shift && (
              <span className={css.period} style={{ background: shift.color }}>
                {shift.label}
              </span>
            )}
            {holidayName(date) && <span className={css.holiday}>{holidayName(date)}</span>}
            {periodsOn(periods, date).map((p) => (
              <span key={p.id} className={css.period} style={{ background: periodBg(p.color) }}>
                {p.title}
                <small>
                  {" "}
                  {Number(p.start.slice(5, 7))}.{Number(p.start.slice(8))}–{Number(p.end.slice(5, 7))}.{Number(p.end.slice(8))}
                </small>
              </span>
            ))}
            {anniversariesOn(anns, date).map((a) => (
              <button key={a.id} type="button" className={css.ann} onClick={() => setAnnOpen(true)}>
                {annEmoji(a.kind)} {a.title}
                {a.calendar === "lunar" && <small> 음력</small>}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* the day's photo (one at most): tap to see it whole, change it or take it off */}
      {photo && (
        <button type="button" className={css.photo} onClick={() => setPhotoOpen(true)} data-ui aria-label="사진 크게 보기">
          {/* eslint-disable-next-line @next/next/no-img-element -- the day's own photo, a data URL */}
          <img src={photo} alt="" />
        </button>
      )}

      <div
        ref={pageRef}
        className={`${css.page} ${fingerDraw ? css.drawMode : ""} ${eraser ? css.eraseMode : ""} ${coaching ? css.withCoach : ""}`}
        // fills the rest of the screen (no scrolling on an empty page), taller when the handwriting needs it
        style={{ minHeight: `${minPageHeight}px` }}
        onClick={onPageClick}
        onPointerDownCapture={onPointerDownCapture}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {anniversariesOn(anns, date)[0] && (
          <span className={css.annBg} aria-hidden>
            {annEmoji(anniversariesOn(anns, date)[0].kind)}
          </span>
        )}
        <EditorContent editor={editor} className={`${css.editorWrap} ${ready ? "" : css.loading}`} />

        <svg className={css.ink} viewBox={`0 0 1000 ${viewH}`} preserveAspectRatio="xMinYMin meet" aria-hidden>
          <PencilGrain />
          <g className={css.highlighters}>
            {highlighters.map((s) => (
              <InkPath key={s.id} s={s} />
            ))}
          </g>
          {inks.map((s) => (
            <InkPath key={s.id} s={s} />
          ))}
        </svg>
        <canvas ref={liveCanvas} className={css.liveInk} aria-hidden />
      </div>

      <div className={css.toolbar} data-ui>
        {/* 사진: one per day */}
        <button
          type="button"
          className={`${css.tool} ${photo ? css.on : ""}`}
          onPointerDown={(ev) => ev.preventDefault()}
          onClick={() => (photo ? setPhotoOpen(true) : photoInput.current?.click())}
          disabled={photoBusy}
          aria-label={photo ? "사진 보기" : "사진 넣기"}
          title={photo ? "사진 보기" : "사진 넣기 (하루에 한 장)"}
        >
          {/* a camera */}
          <svg className={css.toolIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden>
            <path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.8l1.4-2h4.6l1.4 2h1.8A2.5 2.5 0 0 1 20 8.5v8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5z" />
            <circle cx="12" cy="12.5" r="3.4" />
          </svg>
          <span className={css.toolLabel}>{photoBusy ? "넣는 중…" : "사진"}</span>
        </button>
        <input
          ref={photoInput}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            void pickPhoto(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        {!selForeign && (
          <button
            type="button"
            className={`${css.tool} ${css.styleChip}`}
            // keep the caret / selection (and the phone keyboard) where it is
            onPointerDown={(ev) => ev.preventDefault()}
            onClick={() => sel && openPickerFor({ from: sel.from, to: sel.to })}
            title={chipRange ? "선택한 글씨 스타일" : "앞으로 쓸 글씨 스타일"}
          >
            <span className={textStyleClass(chipStyles)}>가</span>
            <span className={css.styleChipLabel}>
              {chipRange ? "선택: " : ""}
              {styleLabel(chipStyles.filter((s) => s !== "sticker"))}
            </span>
          </button>
        )}
        {canDraw && (
        <>
        <button
          type="button"
          className={`${css.tool} ${typing ? css.on : ""}`}
          // keep the caret where it is until the click decides
          onPointerDown={(ev) => ev.preventDefault()}
          onClick={() => {
            if (!editor) return;
            if (editor.view.hasFocus()) return stopTyping(editor);
            setFingerDraw(false); // or the next tap would draw instead of moving the caret
            setEraser(false);
            focusNow(editor, "end");
          }}
          aria-pressed={typing}
          title="키보드로 쓰기 (빈 곳을 손가락으로 눌러도 돼요)"
        >
          ⌨︎<span className={css.toolLabel}>타이핑</span>
        </button>
        <button
          type="button"
          className={css.tool}
          onClick={() => setPicker({ kind: "pen" })}
          aria-label="펜 스타일"
          title="펜 스타일"
        >
          <span
            className={css.penDot}
            style={{ background: pen.color, width: pen.highlighter ? 18 : 10, opacity: pen.highlighter ? 0.7 : 1 }}
          />
          <span className={css.toolLabel}>펜</span>
        </button>
        <button
          type="button"
          className={`${css.tool} ${fingerDraw ? css.on : ""}`}
          data-tut="draw"
          onClick={() => {
            if (!fingerDraw) stopTyping(editor);
            setFingerDraw((v) => !v);
          }}
          aria-pressed={fingerDraw}
          title="손가락·마우스로 필기 (펜슬은 항상 필기)"
        >
          ✍︎<span className={css.toolLabel}>손필기</span>
        </button>
        <button
          type="button"
          className={`${css.tool} ${eraser ? css.on : ""}`}
          onClick={() => setEraser((v) => !v)}
          aria-pressed={eraser}
          title="지우개"
        >
          ⌫<span className={css.toolLabel}>지우개</span>
        </button>
        <button type="button" className={css.tool} onClick={undo} disabled={undoCount === 0} title="필기 되돌리기">
          ↶
        </button>
        </>
        )}
      </div>

      {touch && follow && dirty && !picker && (
        <button
          type="button"
          className={css.followSave}
          style={{ top: follow.top, right: follow.right }}
          // a tap the moment it appears is most likely meant for the page
          onClick={() => {
            if (performance.now() - followShownAt.current < FOLLOW_GUARD_MS) return;
            setSavedAt(follow);
            save();
          }}
          onPointerDown={(e) => e.preventDefault()} // keeps the keyboard and caret where they are until it saves
          data-ui
          data-tut="save"
        >
          ✓ 저장
        </button>
      )}
      {savedFlash && savedAt && !dirty && (
        <span className={css.followSaved} style={{ top: savedAt.top, right: savedAt.right }} aria-live="polite">
          ✓ 저장됨
        </span>
      )}

      {picker?.kind === "pen" && (
        <StylePicker
          pen
          title="펜 고르기"
          subtitle="이미 그린 필기는 그대로예요. 필기하다가 두 번 톡톡 치면 언제든 이 창이 열려요."
          styles={penStyles}
          sticker={penSticker}
          onChange={(styles, sticker) => {
            setPenStyles(styles);
            setPenSticker(sticker);
          }}
          onClose={closePicker}
        />
      )}

      {picker?.kind === "current" && (
        <StylePicker
          title="앞으로 쓸 글씨 (최대 2개)"
          subtitle="이미 쓴 글씨는 그대로예요. 단어를 두 번 탭하면 그 단어만, 드래그로 선택한 뒤 두 번 탭하면 선택한 만큼만 바뀌어요."
          styles={current.styles}
          sticker={current.sticker}
          onChange={setCurrent}
          struck={strikeAt(picker.at)}
          onStrike={(v) => setStrike(picker.at, picker.at, v)}
          onClose={closePicker}
        />
      )}

      {picker?.kind === "range" && rangeInfo && (
        <StylePicker
          title="선택한 글씨 (최대 2개)"
          styles={rangeInfo.styles}
          sticker={rangeInfo.sticker ?? current.sticker}
          onChange={(styles, sticker) => restyleRange(picker.from, picker.to, styles, sticker)}
          struck={strikeAt(picker.from)}
          onStrike={(v) => setStrike(picker.from, picker.to, v)}
          onClose={closePicker}
        />
      )}

      {picker?.kind === "locked" && lockedLine && isForeign(lockedLine.node, me) && (
        <StylePicker
          title="다른 사람이 쓴 줄"
          styles={[]}
          sticker="⭐"
          locked
          onChange={() => {}}
          struck={!!lockedLine.node.attrs.struck}
          onStrike={(v) => setStrike(lockedLine.pos + 1, lockedLine.pos + 1, v)}
          onAddBelow={() => addLineBelow(picker.id)}
          onClose={closePicker}
        />
      )}
      {annOpen && (
        <AnniversarySheet
          date={date}
          list={anns}
          me={me}
          onChange={changeAnns}
          onClose={() => setAnnOpen(false)}
        />
      )}
      {notice && (
        <div className={css.notice} role="alert" data-ui>
          {notice}
        </div>
      )}
      {photoOpen && photo && (
        <div className={css.photoView} onClick={() => setPhotoOpen(false)} data-nogesture data-ui>
          {/* eslint-disable-next-line @next/next/no-img-element -- the day's own photo, a data URL */}
          <img src={photo} alt={`${dayTitle(date)} 사진`} onClick={(e) => e.stopPropagation()} />
          <div className={css.photoActions} onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => {
                setPhotoOpen(false);
                photoInput.current?.click();
              }}
            >
              바꾸기
            </button>
            <button type="button" className={css.photoRemove} onClick={removePhoto}>
              지우기
            </button>
            <button type="button" onClick={() => setPhotoOpen(false)}>
              닫기
            </button>
          </div>
        </div>
      )}
      <Tutorial page="day" overSheet={!!picker} />
      <NameSetup />
    </main>
  );
}
