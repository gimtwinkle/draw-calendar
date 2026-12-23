import KoreanLunarCalendar from "korean-lunar-calendar";

const cache = new Map<string, string>();
const cal = new KoreanLunarCalendar();

/** "11.15" for a "YYYY-MM-DD" day (윤달: "윤4.3"); "" outside the library's range. */
export function lunarLabel(dateKey: string): string {
  const hit = cache.get(dateKey);
  if (hit !== undefined) return hit;
  const [y, m, d] = dateKey.split("-").map(Number);
  let label = "";
  if (cal.setSolarDate(y, m, d)) {
    const l = cal.getLunarCalendar();
    label = `${l.intercalation ? "윤" : ""}${l.month}.${l.day}`;
  }
  cache.set(dateKey, label);
  return label;
}
