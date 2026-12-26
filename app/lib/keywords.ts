import { parseTime } from "./time";

const FILLER = new Set([
  "가기", "하기", "가서", "하러", "가다", "하다", "예정", "있음", "있다", "함",
  "다녀오기", "보기", "및", "그리고", "꼭", "같이",
  "the", "a", "an", "to", "at", "with", "for", "and", "go", "my", "our", "in", "on", "of",
]);
const PARTICLE = /(이랑|하고|에서|에게|한테|으로|랑|로|와|과|을|를|은|는|이|가|에|도)$/;

/** Short label for the month grid: "새벽 5시 엄마랑 병원 가기" → "엄마 병원". */
export function keywordOf(text: string): string {
  const t = parseTime(text);
  const rest = (t ? text.replace(t.match, " ") : text)
    .replace(/[.,!?~·…]/g, " ")
    .trim();
  const words = rest
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => {
      const stripped = w.replace(PARTICLE, "");
      return stripped.length >= 2 ? stripped : w;
    })
    .filter((w) => !FILLER.has(w.toLowerCase()));
  if (words.length === 0) return rest || text.trim();
  return words.slice(0, 2).join(" ");
}
