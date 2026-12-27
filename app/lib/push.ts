import { useSyncExternalStore } from "react";
import { api } from "./api";
import { runsAsApp } from "./install";
import { currentLang } from "./lang";

/**
 * Notifications when someone else adds to a shared schedule (Web Push; server/push.ts, public/sw.js).
 * iPhone and iPad allow them only in the installed app.
 */
export type PushState =
  | "off"
  | "on"
  /** switched off for this site in the browser's (or phone's) settings */
  | "blocked"
  /** iPhone, iPad: after installing */
  | "install"
  | "unsupported";

/** the account this device gets notifications for */
const KEY = "draw-calendar:push";
/** the offer on the month page was answered */
const ASKED = "draw-calendar:push-asked";

/**
 * Browsers inside other apps (KakaoTalk on iPhone) have no service workers. Asked for by name: the build's minifier takes
 * `navigator.serviceWorker` to be always there and drops the check for it, and the month page crashed.
 */
const workers = () => Reflect.get(navigator, "serviceWorker") as ServiceWorkerContainer | undefined;

const listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());

const chosen = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

function current(): PushState {
  if (!("serviceWorker" in navigator && "PushManager" in window && "Notification" in window)) {
    const ua = navigator.userAgent;
    const apple = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    return apple && !runsAsApp() ? "install" : "unsupported";
  }
  if (Notification.permission === "denied") return "blocked";
  return Notification.permission === "granted" && chosen() ? "on" : "off";
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  document.addEventListener("visibilitychange", l); // back from the settings
  return () => {
    listeners.delete(l);
    document.removeEventListener("visibilitychange", l);
  };
};

export const usePush = () => useSyncExternalStore(subscribe, current, () => "unsupported" as PushState);

function bytes(b64: string): Uint8Array<ArrayBuffer> {
  const raw = atob(b64.replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

const same = (a: ArrayBuffer | null, b: Uint8Array) => {
  const x = a && new Uint8Array(a);
  return !!x && x.length === b.length && x.every((v, i) => v === b[i]);
};

async function register(serverKey: string) {
  const sw = await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
  await navigator.serviceWorker.ready;
  const key = bytes(serverKey);
  let sub = await sw.pushManager.getSubscription();
  if (sub && !same(sub.options.applicationServerKey, key)) {
    await sub.unsubscribe(); // made for another server key
    sub = null;
  }
  sub ??= await sw.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  const { endpoint, keys } = sub.toJSON();
  await api("/push", { body: { endpoint, keys, lang: currentLang() } });
}

/** Has to be called right from a tap: that's when the phone lets the question be asked. */
export async function turnOnPush(serverKey: string, userId: string): Promise<void> {
  const answer = await Notification.requestPermission();
  try {
    if (answer !== "granted") return;
    await register(serverKey);
    localStorage.setItem(KEY, userId);
  } finally {
    tell();
  }
}

/** Also before signing out: this device must not get the account's news any more. */
export async function turnOffPush(): Promise<void> {
  if (!chosen()) return;
  const sw = await workers()?.getRegistration("/");
  const sub = await sw?.pushManager.getSubscription();
  if (sub) {
    await api("/push", { method: "DELETE", body: { endpoint: sub.endpoint } }).catch(() => {});
    await sub.unsubscribe().catch(() => {});
  }
  localStorage.removeItem(KEY);
  tell();
}

let kept = "";
/** Once per start: the browser may have changed this device's address, and the language may have changed. */
export function keepPush(serverKey: string, userId: string) {
  if (kept === userId || current() !== "on") return;
  kept = userId;
  if (chosen() !== userId) return void turnOffPush(); // someone else is signed in here now: they choose for themselves
  void register(serverKey).catch(() => {});
}

/** A notification was tapped while a page is open: the page goes there. */
export function followPushes(): () => void {
  const sw = workers();
  if (!sw) return () => {};
  const go = (e: MessageEvent) => {
    const to = (e.data as { open?: unknown } | null)?.open;
    if (typeof to === "string" && /^\/(?!\/)/.test(to)) window.location.assign(to);
  };
  sw.addEventListener("message", go);
  sw.startMessages();
  return () => sw.removeEventListener("message", go);
}

export const pushAsked = () => {
  try {
    return !!localStorage.getItem(ASKED);
  } catch {
    return true;
  }
};
export function answerPush() {
  try {
    localStorage.setItem(ASKED, "1");
  } catch {}
  tell();
}
export const usePushAsked = () => useSyncExternalStore(subscribe, pushAsked, () => true);
