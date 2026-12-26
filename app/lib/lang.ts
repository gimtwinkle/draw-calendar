/**
 * 한국어 / English. The words sit where they are used, both together: L("저장", "Save"). What people write is theirs:
 * nothing written is translated, and times are read in either language (time.ts). (No hooks here: the server reads
 * this file too. useLang is in useLang.ts.)
 */
export type Lang = "ko" | "en";

const KEY = "draw-calendar:lang";
let lang: Lang = "ko";
const listeners = new Set<() => void>();

export function onLang(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

/** The one picked here, else Korean if the device knows any, else English. */
export function currentLang(): Lang {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "ko" || v === "en") return v;
  } catch {}
  return navigator.languages.some((l) => l.toLowerCase().startsWith("ko")) ? "ko" : "en";
}

/** For LangRoot only: what L() answers in from here on. */
export function speak(l: Lang) {
  lang = l;
}

export function setLang(l: Lang) {
  try {
    localStorage.setItem(KEY, l);
  } catch {}
  listeners.forEach((f) => f());
}

export function L<T>(ko: T, en: T): T {
  return lang === "en" ? en : ko;
}
