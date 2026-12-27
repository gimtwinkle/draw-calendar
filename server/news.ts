import KoreanLunarCalendar from "korean-lunar-calendar";
import type { Env } from "./env";
import { sendPush, type PushSub } from "./push";

/** Something new in a schedule, to tell the other members about. */
export interface NewItem {
  kind: "line" | "ink" | "period" | "anniversary";
  /** (of handwriting: the day it is on) */
  id: string;
}

/** A line of the message: on which day, and what. */
interface Said {
  day: string;
  pos: number;
  /** "": handwriting */
  text: string;
}

const WEEK = { ko: ["일", "월", "화", "수", "목", "금", "토"], en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
type Lang = keyof typeof WEEK;

function dayName(day: string, lang: Lang): string {
  const [y, m, d] = day.split("-").map(Number);
  const w = WEEK[lang][new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return lang === "ko" ? `${m}월 ${d}일 (${w})` : `${w}, ${MONTHS[m - 1]} ${d}`;
}

interface Anniversary {
  title?: string;
  calendar?: "solar" | "lunar";
  month: number;
  day: number;
  year: number;
}

/** the day it is on in the year it was added */
function annDay(a: Anniversary): string | null {
  const key = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  if (![a.year, a.month, a.day].every(Number.isInteger)) return null;
  if (a.calendar !== "lunar") return key(a.year, a.month, a.day);
  const cal = new KoreanLunarCalendar();
  if (!cal.setLunarDate(a.year, a.month, a.day, false)) return null;
  const s = cal.getSolarCalendar();
  return key(s.year, s.month, s.day);
}

const short = (s: string) => (s.length > 60 ? `${s.slice(0, 59)}…` : s);

export function compose(name: string | null, items: Said[], cal: string, lang: Lang) {
  const shown = items.slice(0, 3).map((i) => `${dayName(i.day, lang)} ${i.text ? short(i.text) : lang === "ko" ? "손글씨 일정" : "handwritten"}`);
  const more = items.length - shown.length;
  if (more > 0) shown.push(lang === "ko" ? `외 ${more}개` : `and ${more} more`);
  const oneDay = items.every((i) => i.day === items[0].day);
  return {
    title:
      lang === "ko"
        ? name
          ? `${name}님이 새 일정을 썼어요`
          : "새 일정이 있어요"
        : name
          ? `${name} added to the schedule`
          : "Something new in the schedule",
    body: shown.join("\n"),
    url: `${oneDay ? `/day/${items[0].day}?` : `/?m=${items[0].day.slice(0, 7)}&`}cal=${encodeURIComponent(cal)}`,
  };
}

/** Tell everyone in this schedule but the one who wrote it, in the words it has now (written to the end, or gone). */
export async function sendNews(env: Env, cal: string, author: string, items: NewItem[]): Promise<void> {
  const db = env.DB;
  const { results: subs } = await db
    .prepare(
      `select s.endpoint, s.p256dh, s.auth, s.lang from push_subs s
       join members m on m.user_id = s.user_id where m.calendar_id = ? and m.user_id <> ?`,
    )
    .bind(cal, author)
    .all<PushSub & { lang: string }>();
  if (!subs.length) return;

  const said: Said[] = [];
  const ids = (kind: NewItem["kind"]) => items.filter((i) => i.kind === kind).map((i) => i.id);
  // (D1 takes at most 100 bound values)
  const rows = async <T>(sql: string, list: string[]): Promise<T[]> => {
    const out: T[] = [];
    for (let i = 0; i < list.length; i += 90) {
      const part = list.slice(i, i + 90);
      const q = db.prepare(sql.replace("(ids)", `(${part.map(() => "?").join(",")})`)).bind(cal, ...part);
      out.push(...(await q.all<T>()).results);
    }
    return out;
  };
  for (const l of await rows<{ day: string; pos: number; text: string }>(
    "select day, pos, text from lines where calendar_id = ? and deleted = 0 and id in (ids)",
    ids("line"),
  )) {
    if (l.text.trim()) said.push({ day: l.day, pos: l.pos, text: l.text.trim() });
  }
  for (const r of await rows<{ data: string }>(
    "select data from periods where calendar_id = ? and deleted = 0 and id in (ids)",
    ids("period"),
  )) {
    const p = JSON.parse(r.data) as { start?: string; end?: string; title?: string };
    if (!p.start || !p.title) continue;
    const to = p.end && p.end !== p.start ? ` ~ ${Number(p.end.slice(5, 7))}/${Number(p.end.slice(8))}` : "";
    said.push({ day: p.start, pos: 0, text: `${to ? `${to.trim()} ` : ""}${p.title}` });
  }
  for (const r of await rows<{ data: string }>(
    "select data from anniversaries where calendar_id = ? and deleted = 0 and id in (ids)",
    ids("anniversary"),
  )) {
    const a = JSON.parse(r.data) as Anniversary;
    const day = annDay(a);
    if (day && a.title) said.push({ day, pos: 0, text: a.title });
  }
  for (const { day } of await rows<{ day: string }>(
    "select distinct day from strokes where calendar_id = ? and deleted = 0 and day in (ids)",
    ids("ink"),
  )) {
    if (!said.some((s) => s.day === day)) said.push({ day, pos: 0, text: "" });
  }
  if (!said.length) return;
  said.sort((a, b) => a.day.localeCompare(b.day) || a.pos - b.pos);

  const who = await db.prepare("select name from profiles where id = ?").bind(author).first<{ name: string | null }>();
  const messages = { ko: compose(who?.name ?? null, said, cal, "ko"), en: compose(who?.name ?? null, said, cal, "en") };
  await Promise.all(
    subs.map(async (s) => {
      const r = await sendPush(env, s, messages[s.lang === "en" ? "en" : "ko"]);
      if (r === "gone") await db.prepare("delete from push_subs where endpoint = ?").bind(s.endpoint).run();
    }),
  );
}
