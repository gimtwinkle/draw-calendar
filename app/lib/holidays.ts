import KoreanLunarCalendar from "korean-lunar-calendar";
import { addDays, fromKey, toKey } from "./dates";
import { L } from "./lang";

/**
 * Korean public holidays (관공서의 공휴일에 관한 규정), including 대체공휴일.
 * Election days and one-off 임시공휴일 can't be computed; known ones are listed below.
 */
const FIXED: [string, string][] = [
  ["01-01", "신정"],
  ["03-01", "삼일절"],
  ["05-05", "어린이날"],
  ["06-06", "현충일"],
  ["08-15", "광복절"],
  ["10-03", "개천절"],
  ["10-09", "한글날"],
  ["12-25", "성탄절"],
];

const EXTRA: Record<string, string> = {
  "2024-04-10": "국회의원 선거",
  "2024-10-01": "임시공휴일",
  "2025-01-27": "임시공휴일",
  "2025-06-03": "대통령 선거",
  "2026-06-03": "지방선거",
};

const cal = new KoreanLunarCalendar();
function lunarToSolar(y: number, m: number, d: number): string | null {
  if (!cal.setLunarDate(y, m, d, false)) return null;
  const s = cal.getSolarCalendar();
  return toKey(new Date(s.year, s.month - 1, s.day));
}

const dow = (key: string) => fromKey(key)!.getDay();
const cache = new Map<number, Map<string, string>>();

export function holidaysOf(year: number): Map<string, string> {
  const hit = cache.get(year);
  if (hit) return hit;
  const map = new Map<string, string>();
  const add = (key: string, name: string) => map.set(key, map.has(key) ? `${map.get(key)}·${name}` : name);

  for (const [md, name] of FIXED) add(`${year}-${md}`, name);
  const seol = lunarToSolar(year, 1, 1);
  const chuseok = lunarToSolar(year, 8, 15);
  const buddha = lunarToSolar(year, 4, 8);
  const seolDays = seol ? [addDays(seol, -1), seol, addDays(seol, 1)] : [];
  const chuseokDays = chuseok ? [addDays(chuseok, -1), chuseok, addDays(chuseok, 1)] : [];
  seolDays.forEach((k, i) => add(k, i === 1 ? "설날" : "설날 연휴"));
  chuseokDays.forEach((k, i) => add(k, i === 1 ? "추석" : "추석 연휴"));
  if (buddha) add(buddha, "부처님오신날");
  for (const [k, name] of Object.entries(EXTRA)) if (k.startsWith(`${year}-`)) add(k, name);

  // 대체공휴일: the first following weekday that isn't already a holiday.
  const covered = new Set<string>(); // one substitute per day, even if two holidays share it
  const substitute = (from: string) => {
    if (covered.has(from)) return;
    covered.add(from);
    let k = addDays(from, 1);
    while (map.has(k) || dow(k) === 0 || dow(k) === 6) k = addDays(k, 1);
    add(k, "대체공휴일");
  };
  const overlaps = (k: string) => (map.get(k) ?? "").includes("·");
  // 설날·추석: when a day of the break falls on a Sunday or on another holiday.
  for (const days of [seolDays, chuseokDays]) {
    if (year >= 2014 && days.some((k) => dow(k) === 0 || overlaps(k))) substitute(days[2]);
  }
  // 어린이날: a weekend or another holiday.
  const kids = `${year}-05-05`;
  if (year >= 2014 && (dow(kids) === 0 || dow(kids) === 6 || overlaps(kids))) substitute(kids);
  // 국경일 (2021~), 부처님오신날·성탄절 (2023~): a weekend.
  const weekendRule: [string | null, number][] = [
    [`${year}-03-01`, 2021],
    [`${year}-08-15`, 2021],
    [`${year}-10-03`, 2021],
    [`${year}-10-09`, 2021],
    [buddha, 2023],
    [`${year}-12-25`, 2023],
  ];
  for (const [k, since] of weekendRule) {
    if (k && year >= since && (dow(k) === 0 || dow(k) === 6 || (k === buddha && overlaps(k)))) substitute(k);
  }

  cache.set(year, map);
  return map;
}

/** The same days for people reading English. */
const ENGLISH: Record<string, string> = {
  신정: "New Year's Day",
  삼일절: "Independence Movement Day",
  어린이날: "Children's Day",
  현충일: "Memorial Day",
  광복절: "Liberation Day",
  개천절: "Foundation Day",
  한글날: "Hangul Day",
  성탄절: "Christmas",
  설날: "Seollal",
  "설날 연휴": "Seollal holiday",
  추석: "Chuseok",
  "추석 연휴": "Chuseok holiday",
  부처님오신날: "Buddha's Birthday",
  대체공휴일: "Substitute holiday",
  임시공휴일: "Special holiday",
  "국회의원 선거": "General election",
  "대통령 선거": "Presidential election",
  지방선거: "Local elections",
};

export function holidayName(key: string): string | null {
  const name = holidaysOf(Number(key.slice(0, 4))).get(key);
  if (!name) return null;
  return L(name, name.split("·").map((n) => ENGLISH[n] ?? n).join(" · "));
}
