import { useSyncExternalStore } from "react";
import { account } from "./account";
import { getPad, getPhone, getTouch } from "./device";
import { runsAsApp } from "./install";
import { keyboardUp } from "./viewport";

/**
 * A hands-on tutorial: each step asks the user to actually do something, and moves
 * on by itself once they have (the app reports what happened with `tutorialEvent`).
 */
export type Page = "month" | "day";

/** The tutorial comes in parts. The first visit plays "use"; at the end of each, the others are offered. */
export type Guide = "use" | "share" | "devices" | "install";

export const GUIDES: { id: Guide; name: string; about: string; end: string }[] = [
  {
    id: "use",
    name: "기본 사용법",
    about: "쓰기, 꾸미기, 기간 일정, 근무 표시",
    end: "쓴 내용의 키워드와 손글씨가 달력에 보여요. 위의 달력 아이콘을 누르면 오늘 페이지로 바로 가요.",
  },
  {
    id: "share",
    name: "공유하기",
    about: "가족·친구를 초대해서 함께 쓰기",
    end: "함께 쓰는 사람은 공유 아이콘에서 언제든 볼 수 있어요.",
  },
  {
    id: "devices",
    name: "여러 기기에서 쓰기",
    about: "폰·패드·컴퓨터에서 이어 쓰기",
    end: "어느 기기에서든 같은 계정으로 로그인하면 돼요.",
  },
  {
    id: "install",
    name: "앱으로 설치하기",
    about: "홈 화면에 넣고 앱처럼 쓰기",
    end: "이제 아이콘을 눌러 바로 열 수 있어요.",
  },
];

export interface Step {
  /** saved, to pick up where the user left off */
  id: string;
  /** which part it's in; steps of a part are next to each other */
  guide: Guide;
  page: Page;
  title: string;
  body: string;
  /** body on phones, when it differs */
  phoneBody?: string;
  /** in a few words, for the one line left of the card while the keyboard is up (else the title) */
  brief?: string;
  /** body on computers (no touch screen), when it differs */
  pcBody?: string;
  /** the step ends when this happens; steps without one end with a button */
  wait?: string;
  button?: string;
  /** what to point at: the first selector that finds something on screen */
  target?: string[];
  /** only on tablets / phones / touch screens / computers without one */
  only?: "pad" | "phone" | "touch" | "pc";
  /** "server": signing in is possible here; "signedIn": signed in; "browser": not the installed app */
  needs?: "server" | "signedIn" | "browser";
}

export const STEPS: Step[] = [
  {
    id: "welcome",
    guide: "use",
    page: "month",
    title: "whatev 사용법",
    body: "먼저 달력 글씨 크기를 골라 주세요(테마에서 언제든 바꿀 수 있어요). 그다음 쓰기 → 꾸미기 → 기간 일정 → 근무 표시까지 3분이면 돼요.",
    button: "시작하기",
  },
  {
    id: "open",
    guide: "use",
    page: "month",
    title: "날짜 열기",
    body: "오늘 날짜를 눌러 보세요.",
    wait: "enter-day",
    target: ["[data-today]"],
  },
  {
    id: "type",
    guide: "use",
    page: "day",
    title: "그냥 쓰기",
    body: "빈 곳을 눌러 ‘3시 병원’처럼 한 줄 써 보세요. 똑같지 않아도 돼요. 다 쓰고 잠깐 멈추면 글씨 옆에 뜨는 ‘✓ 저장’까지 눌러 주세요.",
    phoneBody:
      "빈 곳을 눌러 ‘3시 병원’처럼 한 줄 써 보세요. 똑같지 않아도 돼요. 다 쓰면 오른쪽 아래에 뜨는 ‘✓ 저장’까지 눌러 주세요.",
    pcBody: "버튼 없이 바로 ‘3시 병원’처럼 한 줄 써 보세요. 똑같지 않아도 돼요. 다 쓰면 Ctrl+S(맥은 ⌘S)로 저장해 주세요.",
    brief: "‘3시 병원’처럼 쓰고 ✓ 저장 누르기",
    wait: "wrote",
    target: ["[data-tut=save]"],
  },
  {
    id: "style",
    guide: "use",
    page: "day",
    title: "글씨 스타일 고르기",
    body: "글씨가 없는 빈 곳을 두 번 탭해 보세요. 앞으로 쓸 글씨 스타일을 고를 수 있어요.",
    wait: "picker-current",
  },
  {
    id: "decorate",
    guide: "use",
    page: "day",
    title: "글씨 + 꾸미기",
    body: "얇은·두꺼운 글씨, 색깔·형광펜·색연필·스티커 중에서 두 개까지 골라 ‘완료’를 눌러 보세요. 이제부터 쓰는 글씨만 바뀌어요.",
    wait: "picker-close",
  },
  {
    id: "restyle",
    guide: "use",
    page: "day",
    title: "단어만 바꾸기",
    body: "이미 쓴 단어를 두 번 클릭해 보세요. 그 단어만 바꿀 수 있어요. 드래그로 고른 뒤 두 번 클릭하면 고른 만큼만 바뀌어요.",
    wait: "picker-range",
    only: "pc",
  },
  {
    id: "sort",
    guide: "use",
    page: "day",
    title: "시간순 정리",
    body: "빈 곳을 눌러 Enter로 줄을 바꿔 ‘새벽 5시 출발’을 쓰고 잠깐 멈추면 글씨 옆에 ‘✓ 저장’이 떠요. 눌러 보세요. 시간순으로 정리돼요.",
    phoneBody:
      "빈 곳을 눌러 Enter로 줄을 바꿔 ‘새벽 5시 출발’을 쓰면 오른쪽 아래에 ‘✓ 저장’이 떠요. 눌러 보세요. 시간순으로 정리돼요.",
    pcBody:
      "스타일을 고르고 완료한 뒤, Enter로 줄을 바꿔 ‘새벽 5시 출발’을 쓰고 Ctrl+S(맥은 ⌘S)를 눌러 보세요. 저장되면서 시간순으로 정리돼요.",
    brief: "‘새벽 5시 출발’ 쓰고 ✓ 저장 누르기",
    wait: "saved",
    target: ["[data-tut=save]"],
  },
  {
    id: "ink",
    guide: "use",
    page: "day",
    title: "손글씨",
    body: "펜슬로 페이지에 바로 써 보세요. 손가락으로 쓰려면 ‘손필기’를, 다시 키보드로 쓰려면 ‘타이핑’을 눌러요.",
    wait: "ink",
    target: ["[data-tut=draw]"],
    only: "pad",
  },
  {
    id: "pen",
    guide: "use",
    page: "day",
    title: "펜 바꾸기",
    body: "필기하다가 두 번 톡톡 치면 펜을 고를 수 있어요. 해 보세요.",
    wait: "picker-pen",
    only: "pad",
  },
  {
    id: "swipe",
    guide: "use",
    page: "day",
    title: "다음 날로 넘기기",
    body: "글씨가 없는 곳을 손가락으로 왼쪽으로 쓱 밀어 보세요. 다음 날로 넘어가요. 오른쪽으로 밀면 전날로 돌아와요.",
    wait: "swipe-day",
    only: "touch",
  },
  {
    id: "back",
    guide: "use",
    page: "day",
    title: "달력으로",
    body: "왼쪽 위를 눌러 달력으로 돌아가 보세요.",
    wait: "enter-month",
    target: ["[data-tut=back]"],
  },
  // ---- days that span: 기간 일정 ----
  {
    id: "period",
    guide: "use",
    page: "month",
    title: "기간 일정 만들기",
    body: "날짜 하나를 누른 채 며칠 뒤 날짜까지 끌어 보세요. 여행·방학처럼 여러 날에 걸친 일정을 넣을 수 있어요.",
    phoneBody:
      "날짜 하나를 꾹 누르고 있다가, 그대로 며칠 뒤 날짜까지 끌어 보세요. 여행·방학처럼 여러 날에 걸친 일정을 넣을 수 있어요.",
    wait: "period-sheet",
  },
  {
    id: "period-save",
    guide: "use",
    page: "month",
    title: "이름과 색",
    body: "‘겨울방학’처럼 이름을 쓰고 색을 고른 뒤 ‘기간 일정 넣기’를 눌러 보세요. 달력에 막대로 걸쳐 보여요.",
    brief: "이름을 쓰고 ‘기간 일정 넣기’ 누르기",
    wait: "period-saved",
  },
  {
    id: "period-move",
    guide: "use",
    page: "month",
    title: "옮기고 늘이기",
    body: "막대를 꾹 눌러 끌면 통째로 옮겨지고, 양 끝을 잡아 끌면 기간이 늘거나 줄어요. 해 보세요. 막대를 톡 누르면 이름·색을 고치거나 지울 수 있어요.",
    wait: "period-dragged",
    button: "다음",
    target: ["[class*=slot]:not([aria-hidden]) [data-bar]"],
  },
  // ---- shift work: 근무 ----
  {
    id: "shift",
    guide: "use",
    page: "month",
    title: "근무 표시",
    body: "오른쪽 위 사람이 붙은 달력 아이콘(근무)을 눌러 보세요. 날짜에 들어가지 않고도 주간·야간·비번·휴무를 달력에 바로 표시해요.",
    wait: "shift-on",
    target: ["[data-tut=shift]"],
  },
  {
    id: "shift-stamp",
    guide: "use",
    page: "month",
    title: "근무 찍기",
    body: "아래에서 ‘주간’을 고르고 날짜를 눌러 보세요. 끌면 여러 날에 한 번에, 같은 걸 한 번 더 누르면 지워져요. 다 했으면 ‘완료’를 눌러요.",
    wait: "shift-done",
    target: ["[data-tut=stamps]"],
  },
  // ---- 월 · 주 ----
  {
    id: "week",
    guide: "use",
    page: "month",
    title: "주 보기",
    body: "위의 ‘주’를 눌러 보세요. 토요일부터 다음 일요일까지 아홉 칸으로 크게 보여요.",
    wait: "layout-week",
    target: ["[data-tut=week]"],
  },
  {
    id: "snap",
    guide: "use",
    page: "month",
    title: "넘겨 보기",
    body: "위아래로 스크롤해 보세요. 놓으면 탁 하고 다음 주(지난주)에 맞춰져요. ‘월’에서도 똑같이 한 달씩 넘어가요.",
    phoneBody:
      "위로 밀었다가 손을 놓아 보세요. 탁 하고 다음 주로 넘어가요. 아래로 밀면 지난주예요. ‘월’에서도 똑같이 한 달씩 넘어가요.",
    wait: "page-moved",
    button: "다음",
  },
  // ---- writing together ----
  {
    id: "share",
    guide: "share",
    page: "month",
    title: "함께 쓰기",
    body: "오른쪽 위 사람 모양 아이콘(공유)을 눌러 보세요. 가족·친구를 초대해서 같은 스케줄을 함께 쓸 수 있어요.",
    wait: "account-open",
    target: ["[data-tut=share]"],
    needs: "server",
  },
  {
    id: "login",
    guide: "share",
    page: "month",
    title: "로그인",
    body: "카카오나 Google로 로그인해 보세요. 이 기기에 쓴 내용은 그대로 가져갈 수 있어요. 지금은 혼자 쓰려면 ‘나중에’를 눌러요.",
    wait: "signed-in",
    button: "나중에",
    target: ["[data-tut=login]", "[data-tut=share]"],
    needs: "server",
  },
  {
    id: "invite",
    guide: "share",
    page: "month",
    title: "초대 링크 만들기",
    body: "공유 아이콘에서 ‘초대 링크 만들기’를 눌러 보세요. 처음이면 내 이름을 먼저 정해요. 함께 쓸 때 내가 쓴 줄 앞에 붙는 이름이에요.",
    wait: "invite-link",
    target: ["[data-tut=invite]", "[data-tut=share]"],
    needs: "signedIn",
  },
  {
    id: "send",
    guide: "share",
    page: "month",
    title: "링크 보내기",
    body: "‘복사’나 ‘공유’로 카톡·문자에 보내 보세요. 받은 사람이 링크를 열고 로그인하면 이 스케줄을 함께 써요. 링크는 14일 동안 쓸 수 있어요.",
    wait: "invite-sent",
    button: "다음",
    target: ["[data-tut=invite-send]", "[data-tut=share]"],
    needs: "signedIn",
  },
  {
    id: "together",
    guide: "share",
    page: "month",
    title: "같이 쓰면",
    body: "누가 쓰든 모두의 화면에 바로 나타나고, 줄마다 쓴 사람 이름표가 붙어요. 혼자 쓸 땐 이름이 보이지 않아요. 함께 쓰는 사람은 공유 아이콘에서 볼 수 있어요.",
    button: "다음",
    needs: "server",
  },
  // ---- the same schedule on every device ----
  {
    id: "devices-open",
    guide: "devices",
    page: "month",
    title: "계정 화면 열기",
    body: "오른쪽 위 사람 모양 아이콘을 눌러 보세요. 계정을 연결하면 폰·패드·컴퓨터에서 같은 스케줄을 이어서 쓸 수 있어요.",
    wait: "account-open",
    target: ["[data-tut=share]"],
    needs: "server",
  },
  {
    id: "devices-login",
    guide: "devices",
    page: "month",
    title: "로그인",
    body: "카카오나 Google로 로그인해 보세요. 스케줄이 계정에 저장돼서 기기를 바꿔도 그대로 있어요. 지금 안 하려면 ‘나중에’를 눌러요.",
    wait: "signed-in",
    button: "나중에",
    target: ["[data-tut=login]", "[data-tut=share]"],
    needs: "server",
  },
  {
    id: "devices-other",
    guide: "devices",
    page: "month",
    title: "다른 기기에서 열기",
    body: "다른 폰·패드·컴퓨터에서 whatev를 열고, 같은 방법으로 로그인해 보세요. 카카오로 했으면 거기서도 카카오로요. 같은 스케줄이 열리고, 한쪽에서 쓰면 다른 쪽에도 바로 나타나요.",
    button: "다음",
    needs: "server",
  },
  {
    id: "devices-left",
    guide: "devices",
    page: "month",
    title: "그 기기에 쓴 내용이 있다면",
    body: "로그인하기 전에 그 기기에 써 둔 내용이 있으면, 합칠지 물어봐요. ‘합치기’를 누르면 지금 스케줄에 더해져요.",
    button: "다음",
    needs: "server",
  },
  // ---- on the home screen ----
  {
    id: "install",
    guide: "install",
    page: "month",
    title: "앱으로 설치",
    body: "오른쪽 위 내려받기 아이콘을 눌러 보세요. 홈 화면에 앱으로 넣는 방법을 순서대로 알려 줘요. 앱으로 열면 주소창 없이 더 넓게 써요.",
    phoneBody:
      "오른쪽 위 ⋯을 누르고 ‘앱으로 설치’를 눌러 보세요. 홈 화면에 앱으로 넣는 방법을 순서대로 알려 줘요. 앱으로 열면 주소창 없이 더 넓게 써요.",
    pcBody: "오른쪽 위 내려받기 아이콘을 눌러 보세요. 앱으로 설치하면 주소창 없는 창으로 바로 열려요.",
    wait: "install-close",
    button: "다음",
    target: ["[data-tut=install-item]", "[data-tut=install]", "[data-tut=menu]"],
    needs: "browser",
  },
  {
    id: "install-open",
    guide: "install",
    page: "month",
    title: "앱에서 이어 쓰기",
    body: "이제 홈 화면의 whatev 아이콘으로 열어 보세요. 아이폰·아이패드에서는 앱이 빈 달력으로 시작할 수 있어요. 같은 계정으로 로그인하면 쓰던 내용이 그대로 보여요.",
    pcBody: "이제 whatev 아이콘으로 바로 열 수 있어요. 달력이 비어 있으면 같은 계정으로 로그인해 보세요. 쓰던 내용이 그대로 보여요.",
    button: "다음",
    needs: "server",
  },
];

/** Whether a step is for this device and account. */
export function applies(st: Step): boolean {
  if (st.only === "pad" && !getPad()) return false;
  if (st.only === "phone" && !getPhone()) return false;
  if (st.only === "touch" && !getTouch()) return false;
  if (st.only === "pc" && getTouch()) return false;
  const status = account().status;
  if (st.needs === "server" && status === "off") return false;
  if (st.needs === "signedIn" && status !== "ready") return false;
  if (st.needs === "browser" && runsAsApp()) return false;
  return true;
}

/** Whether a part has anything to show here (no sharing without a server, no installing in the installed app). */
function guideApplies(g: Guide): boolean {
  if (g === "install") return !runsAsApp();
  return g === "use" || account().status !== "off";
}

/** The steps a part counts ("2/5"), whatever the user does on the way. */
export function countedSteps(g: Guide): number[] {
  return STEPS.map((_, i) => i).filter((i) => {
    const st = STEPS[i];
    return st.guide === g && st.id !== "welcome" && (st.needs === "signedIn" ? guideApplies(g) : applies(st));
  });
}

/** The parts to offer: all of them, or after finishing one, the others. */
export function guidesToOffer(done: Guide | null): typeof GUIDES {
  return GUIDES.filter((g) => g.id !== done && guideApplies(g.id));
}

export interface TutorialState {
  active: boolean;
  i: number;
  /** "잘했어요" moment between steps */
  cheer: boolean;
  /** choosing a part: opened by hand, or right after finishing `done` */
  menu?: { done: Guide | null };
}

const KEY = "draw-calendar:tutorial";
const OFF: TutorialState = { active: false, i: 0, cheer: false };
let state: TutorialState | null = null;
const listeners = new Set<() => void>();

function set(next: TutorialState) {
  state = next;
  try {
    localStorage.setItem(KEY, next.active ? STEPS[next.i].id : "done");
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
  else {
    let i = Math.max(
      0,
      STEPS.findIndex((st) => st.id === saved),
    );
    // Left off at a step this device doesn't get (any more).
    if (STEPS[i].only && !applies(STEPS[i])) i = Math.max(0, nextIndex(i));
    state = { active: true, i, cheer: false };
  }
  return state;
}

/** The next step of the same part that applies to this device and account (-1: that was the last). */
function nextIndex(i: number): number {
  const { guide } = STEPS[i];
  for (let n = i + 1; n < STEPS.length && STEPS[n].guide === guide; n++) {
    if (!applies(STEPS[n])) continue;
    if (STEPS[n].wait === "signed-in" && account().status === "ready") continue; // already is
    return n;
  }
  return -1;
}

let cheerTimer = 0;

export function nextStep() {
  const s = get();
  if (!s.active) return;
  const n = nextIndex(s.i);
  if (n < 0) set({ ...OFF, menu: { done: STEPS[s.i].guide } });
  else set({ active: true, i: n, cheer: false });
}

/** Something the tutorial may be waiting for just happened. */
export function tutorialEvent(name: string) {
  const s = get();
  if (!s.active || s.cheer || STEPS[s.i].wait !== name) return;
  window.clearTimeout(cheerTimer);
  cheer(s.i);
}

/** "잘했어요" for step `i`: once the keyboard is down and the whole page is back in view. */
function cheer(i: number) {
  const s = get();
  if (!s.active || s.cheer || s.i !== i) return;
  if (keyboardUp()) {
    window.clearTimeout(cheerTimer);
    cheerTimer = window.setTimeout(() => cheer(i), 200);
    return;
  }
  set({ ...s, cheer: true });
  window.clearTimeout(cheerTimer);
  cheerTimer = window.setTimeout(nextStep, 1100);
}

/** Stop here (or close the list of parts). */
export function skipTutorial() {
  window.clearTimeout(cheerTimer);
  set(OFF);
}

/** The list of parts to choose from. */
export function openGuides() {
  window.clearTimeout(cheerTimer);
  set({ ...OFF, menu: { done: null } });
}

export function startGuide(g: Guide) {
  window.clearTimeout(cheerTimer);
  set({ active: true, i: STEPS.findIndex((st) => st.guide === g), cheer: false });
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
