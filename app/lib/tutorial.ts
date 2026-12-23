import { useSyncExternalStore } from "react";
import { getPad } from "./device";

/**
 * A hands-on tutorial: each step asks the user to actually do something, and moves
 * on by itself once they have (the app reports what happened with `tutorialEvent`).
 */
export type Page = "month" | "day";

export interface Step {
  page: Page;
  title: string;
  body: string;
  /** the step ends when this happens; steps without one end with a button */
  wait?: string;
  button?: string;
  /** CSS selector of what to point at */
  target?: string;
  padOnly?: boolean;
}

export const STEPS: Step[] = [
  {
    page: "month",
    title: "손글씨 스케줄러 사용법",
    body: "1분이면 돼요. 직접 따라 해 보면서 익혀요.",
    button: "시작하기",
  },
  { page: "month", title: "날짜 열기", body: "오늘 날짜를 눌러 보세요.", wait: "enter-day", target: "[data-today]" },
  {
    page: "day",
    title: "그냥 쓰기",
    body: "버튼 없이 바로 써요. ‘3시 병원’처럼 한 줄 써 보세요.",
    wait: "typed",
  },
  {
    page: "day",
    title: "글씨 스타일 고르기",
    body: "글씨가 없는 빈 곳을 두 번 탭해 보세요. 앞으로 쓸 글씨 스타일을 고를 수 있어요.",
    wait: "picker-current",
  },
  {
    page: "day",
    title: "글씨 + 꾸미기",
    body: "글씨(얇은·두꺼운)에서 하나, 꾸미기(색깔·형광펜·색연필·스티커)에서 하나까지 고르고 ‘완료’를 눌러 보세요. 이제부터 쓰는 글씨만 바뀌어요.",
    wait: "picker-close",
  },
  {
    page: "day",
    title: "단어만 바꾸기",
    body: "이미 쓴 단어를 두 번 탭해 보세요. 그 단어만 바꿀 수 있어요. 드래그로 고른 뒤 두 번 탭하면 고른 만큼만 바뀌어요.",
    wait: "picker-range",
  },
  {
    page: "day",
    title: "시간순 정리",
    body: "스타일을 고르고 완료한 뒤, Enter로 줄을 바꿔 ‘새벽 5시 출발’을 쓰고 저장을 눌러 보세요. 시간순으로 정리돼요.",
    wait: "saved",
    target: "[data-tut=save]",
  },
  {
    page: "day",
    title: "손글씨",
    body: "펜슬로 페이지에 바로 써 보세요. 손가락으로 쓰려면 ‘손필기’를 켜요.",
    wait: "ink",
    target: "[data-tut=draw]",
    padOnly: true,
  },
  {
    page: "day",
    title: "펜 바꾸기",
    body: "필기하다가 두 번 톡톡 치면 펜을 고를 수 있어요. 해 보세요.",
    wait: "picker-pen",
    padOnly: true,
  },
  {
    page: "day",
    title: "달력으로",
    body: "왼쪽 위를 눌러 달력으로 돌아가 보세요.",
    wait: "enter-month",
    target: "[data-tut=back]",
  },
  {
    page: "month",
    title: "다 됐어요! 🎉",
    body: "쓴 내용의 키워드와 손글씨가 달력에 보여요. 사용법은 오른쪽 위 ?에서 언제든 다시 볼 수 있어요.",
    button: "완료",
  },
];

export interface TutorialState {
  active: boolean;
  i: number;
  /** "잘했어요" moment between steps */
  cheer: boolean;
}

const KEY = "draw-calendar:tutorial";
const OFF: TutorialState = { active: false, i: 0, cheer: false };
let state: TutorialState | null = null;
const listeners = new Set<() => void>();

function set(next: TutorialState) {
  state = next;
  try {
    localStorage.setItem(KEY, next.active ? String(next.i) : "done");
  } catch {}
  listeners.forEach((l) => l());
}

function get(): TutorialState {
  if (state) return state;
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {}
  // First visit: start right away. Otherwise pick up where they left off.
  if (saved === "done") state = OFF;
  else state = { active: true, i: Math.min(Number(saved) || 0, STEPS.length - 1), cheer: false };
  return state;
}

/** The next step that applies to this device. */
function nextIndex(i: number): number {
  let n = i + 1;
  while (n < STEPS.length && STEPS[n].padOnly && !getPad()) n++;
  return n;
}

let cheerTimer = 0;

export function nextStep() {
  const s = get();
  if (!s.active) return;
  const n = nextIndex(s.i);
  if (n >= STEPS.length) set(OFF);
  else set({ active: true, i: n, cheer: false });
}

/** Something the tutorial may be waiting for just happened. */
export function tutorialEvent(name: string) {
  const s = get();
  if (!s.active || s.cheer || STEPS[s.i].wait !== name) return;
  set({ ...s, cheer: true });
  window.clearTimeout(cheerTimer);
  cheerTimer = window.setTimeout(nextStep, 1100);
}

export function skipTutorial() {
  window.clearTimeout(cheerTimer);
  set(OFF);
}

export function startTutorial() {
  window.clearTimeout(cheerTimer);
  set({ active: true, i: 0, cheer: false });
}

export function useTutorial(): TutorialState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    get,
    () => OFF,
  );
}
