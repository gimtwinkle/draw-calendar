import { monthGrid, monthKey, weekdays, yearMonth } from "./dates";
import { anniversariesOn, type Anniversary } from "./anniversary";
import { holidayName } from "./holidays";
import { strokePath } from "./ink";
import { packInk } from "./inkLayout";
import { periodBg, weekSegments, type Period } from "./period";
import { styledRest } from "./runs";
import { shiftsOn, type ShiftBook } from "./shift";
import { formatMinutes, parseTime, sortKeepingFixes } from "./time";
import type { DayDoc } from "./types";

/**
 * The month as a picture, drawn straight onto a canvas (sharper and steadier than a screenshot):
 * the days with their lines and handwriting, period bars, shift marks, holidays, in the theme's colors.
 */
export interface MonthPicture {
  year: number;
  /** 0–11 */
  month: number;
  docs: Record<string, DayDoc>;
  periods: Period[];
  shifts: ShiftBook;
  /** only this member's (null: everyone's) */
  who: string | null;
  anns: Anniversary[];
  today: string;
}

/** "share": 4:5, the month filling it. "wallpaper": the phone's shape, the top left clear for the clock. */
export type PictureKind = "share" | "wallpaper";

const W = 1080;

export async function drawMonth(m: MonthPicture, kind: PictureKind): Promise<Blob> {
  await document.fonts?.ready;
  const ratio = kind === "wallpaper" ? Math.min(2.3, Math.max(1.6, screen.height / screen.width || 2.16)) : 1.25;
  const H = Math.round(W * ratio);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  const css = getComputedStyle(document.documentElement);
  const v = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  // "var(--tag-peach)" → its color
  const resolve = (c: string) => {
    const m = /^var\((--[\w-]+)\)$/.exec(c);
    return m ? v(m[1], "#eee") : c;
  };
  const C = {
    paper: v("--paper", "#fdf6f3"),
    surface: v("--surface", "#fff"),
    ink: v("--ink", "#36302d"),
    muted: v("--muted", "#9a908c"),
    line: v("--line", "#efe3df"),
    red: v("--red", "#e5383b"),
    blue: v("--blue", "#2e62d9"),
    accent: v("--accent", "#f07c76"),
    accentSoft: v("--accent-soft", "#fde0dd"),
  };
  const family = getComputedStyle(document.body).fontFamily || "sans-serif";
  const font = (px: number, weight = 400) => `${weight} ${px}px ${family}`;

  ctx.fillStyle = C.paper;
  ctx.fillRect(0, 0, W, H);

  // where the month goes
  const pad = 44;
  const top = kind === "wallpaper" ? Math.round(H * 0.36) : 56;
  const bottom = kind === "wallpaper" ? Math.round(H * 0.07) : 56;
  const box = { x: pad, y: top, w: W - pad * 2, h: H - top - bottom };

  // title
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = C.ink;
  ctx.font = font(kind === "wallpaper" ? 46 : 52, 700);
  ctx.fillText(yearMonth(m.year, m.month), box.x + 4, box.y + 50);
  ctx.font = font(26, 700);
  ctx.fillStyle = C.accent;
  ctx.textAlign = "right";
  ctx.fillText("whatev", box.x + box.w - 4, box.y + 48);
  ctx.textAlign = "left";

  // weekday row
  const gap = 6;
  const colW = (box.w - gap * 6) / 7;
  const wdY = box.y + 96;
  ctx.font = font(24, 500);
  ctx.textAlign = "center";
  weekdays().forEach((w, i) => {
    ctx.fillStyle = i === 0 ? C.red : i === 6 ? C.blue : C.muted;
    ctx.fillText(w, box.x + i * (colW + gap) + colW / 2, wdY);
  });
  ctx.textAlign = "left";

  // the weeks: only rows that have days of this month
  const key = monthKey(m.year, m.month);
  const grid = monthGrid(m.year, m.month);
  const weeks = Array.from({ length: 6 }, (_, r) => grid.slice(r * 7, r * 7 + 7)).filter((w) =>
    w.some((d) => d.startsWith(key)),
  );
  const gridTop = wdY + 20;
  const rowH = (box.y + box.h - gridTop - gap * (weeks.length - 1)) / weeks.length;
  const numSize = 26;
  const barH = 26;
  const barStep = 30;
  const barTop = 50;

  weeks.forEach((week, r) => {
    const y = gridTop + r * (rowH + gap);
    const { segments, lanes } = weekSegments(m.periods, week);

    week.forEach((d, c) => {
      const x = box.x + c * (colW + gap);
      const outside = !d.startsWith(key);
      const holiday = holidayName(d);
      ctx.save();
      ctx.globalAlpha = outside ? 0.45 : 1;
      roundRect(ctx, x, y, colW, rowH, 12);
      ctx.fillStyle = holiday && !outside ? C.accentSoft : C.surface;
      ctx.fill();
      ctx.clip();

      // the day number (today: in a circle)
      const dayColor = c === 0 || holiday ? C.red : c === 6 ? C.blue : C.ink;
      const num = String(Number(d.slice(8)));
      ctx.font = font(numSize, 700);
      if (d === m.today) {
        const tw = ctx.measureText(num).width;
        roundRect(ctx, x + 8, y + 9, tw + 20, 36, 18);
        ctx.fillStyle = C.accent;
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.fillText(num, x + 18, y + 37);
      } else {
        ctx.fillStyle = dayColor;
        ctx.fillText(num, x + 12, y + 37);
      }

      // under the number (and the row's bars): holiday, anniversaries, the day's lines
      let ty = y + barTop + lanes * barStep + 6;
      const line = (text: string, color: string, weight = 400, size = 21) => {
        if (ty + size > y + rowH - 4) return false;
        ctx.font = font(size, weight);
        ctx.fillStyle = color;
        ctx.fillText(fit(ctx, text, colW - 18), x + 10, ty + size * 0.85);
        ty += size * 1.3;
        return true;
      };
      if (holiday) line(holiday, C.red, 700, 19);
      for (const a of anniversariesOn(m.anns, d)) line(a.title, C.ink, 700, 19);
      const doc = m.docs[d];
      for (const e of sortKeepingFixes(doc?.entries ?? [])) {
        const t = parseTime(e.text);
        const rest = styledRest(e)
          .map((r) => (r.styles.includes("sticker") ? (r.sticker ?? "") : "") + r.text)
          .join("")
          .trim();
        const bold = (e.runs ?? []).some((r) => r.styles.includes("bold"));
        const before = ty;
        ctx.save();
        if (e.struck) ctx.globalAlpha *= 0.45;
        if (t && colW > 180) {
          // wide cells: the time, small, before the words
          if (ty + 21 > y + rowH - 4) {
            ctx.restore();
            break;
          }
          ctx.font = font(16, 500);
          ctx.fillStyle = C.muted;
          const time = formatMinutes(t.minutes);
          ctx.fillText(time, x + 10, ty + 18);
          ctx.font = font(21, bold ? 700 : 400);
          ctx.fillStyle = C.ink;
          const tw = ctx.measureText(time).width * 0.8 + 6;
          ctx.fillText(fit(ctx, rest, colW - 18 - tw), x + 10 + tw, ty + 18);
          ty += 21 * 1.3;
        } else if (!line(rest || e.text, C.ink, bold ? 700 : 400)) {
          ctx.restore();
          break;
        }
        if (e.struck) {
          ctx.fillStyle = C.ink;
          ctx.fillRect(x + 10, before + 12, colW - 20, 2);
        }
        ctx.restore();
      }

      // handwriting: packed tight and scaled into the room that's left
      const ink = doc && doc.strokes.length > 0 ? packInk(doc.strokes) : null;
      if (ink) {
        const roomH = y + rowH - 8 - ty;
        const roomW = colW - 16;
        if (roomH > 18) {
          const k = Math.min(roomW / ink.width, roomH / ink.height, 28 / ink.letter);
          ctx.save();
          ctx.translate(x + 8, ty + 2);
          ctx.scale(k, k);
          for (const hl of [true, false]) {
            for (const { s, dx, dy } of ink.items) {
              if (!!s.highlighter !== hl) continue;
              if (s.sticker) {
                ctx.font = `${s.size}px ${family}`;
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillText(s.sticker, s.points[0][0] + dx, s.points[0][1] + dy);
                ctx.textAlign = "left";
                ctx.textBaseline = "alphabetic";
                continue;
              }
              ctx.save();
              ctx.translate(dx, dy);
              ctx.globalAlpha = hl ? 0.5 : s.pencil ? 0.75 : 1;
              ctx.fillStyle = s.color;
              ctx.fill(new Path2D(strokePath(s.points, s)));
              ctx.restore();
            }
          }
          ctx.restore();
        }
      }

      // the shift marks, bottom right
      let right = x + colW - 8;
      for (const shift of shiftsOn(m.shifts, d, m.who).reverse()) {
        const label = colW > 120 ? shift.label : shift.short;
        ctx.font = font(18, 600);
        const tw = ctx.measureText(label).width;
        const bw = tw + 14;
        if (right - bw < x) break; // no more room
        roundRect(ctx, right - bw, y + rowH - 34, bw, 26, 6);
        ctx.fillStyle = resolve(shift.bg);
        ctx.fill();
        ctx.fillStyle = C.ink;
        ctx.fillText(label, right - bw + 7, y + rowH - 15);
        right -= bw + 4;
      }
      ctx.restore();
    });

    // the row's period bars, over the cells
    for (const g of segments) {
      const x0 = box.x + g.from * (colW + gap) + (g.fromBefore ? 0 : 4);
      const x1 = box.x + g.to * (colW + gap) + colW - (g.goesOn ? 0 : 4);
      const by = y + barTop + g.lane * barStep;
      ctx.save();
      roundRect(ctx, x0, by, x1 - x0, barH, [
        g.fromBefore ? 0 : 6,
        g.goesOn ? 0 : 6,
        g.goesOn ? 0 : 6,
        g.fromBefore ? 0 : 6,
      ]);
      ctx.fillStyle = resolve(periodBg(g.period.color));
      ctx.fill();
      ctx.clip();
      ctx.font = font(18, 600);
      ctx.fillStyle = C.ink;
      ctx.fillText(g.period.title, x0 + 8, by + 19);
      ctx.restore();
    }
  });

  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("no image"))), "image/png"));
}

/** The text, shortened with "…" to fit the width (in the current font). */
function fit(ctx: CanvasRenderingContext2D, text: string, width: number): string {
  if (ctx.measureText(text).width <= width) return text;
  const chars = [...text];
  while (chars.length > 1 && ctx.measureText(chars.join("") + "…").width > width) chars.pop();
  return chars.join("").trimEnd() + "…";
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number | [number, number, number, number],
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
