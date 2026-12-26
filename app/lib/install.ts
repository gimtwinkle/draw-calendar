import { useSyncExternalStore } from "react";

/** Installing whatev as an app (home screen, dock, taskbar). */

/** Chrome, Edge and Android browsers offer their own install window through this event. */
type InstallPrompt = Event & { prompt: () => Promise<{ outcome: "accepted" | "dismissed" }> };

let offer: InstallPrompt | null = null;
let installed = false;
const subs = new Set<() => void>();
const tell = () => subs.forEach((f) => f());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // shown when 설치 is tapped, not on its own
    offer = e as InstallPrompt;
    tell();
  });
  window.addEventListener("appinstalled", () => {
    offer = null;
    installed = true;
    tell();
  });
}
const watch = (f: () => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};

/** Running as the installed app, or just installed. */
export const runsAsApp = () =>
  installed ||
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** Already the installed app (or just installed): nothing to offer. */
export const useIsApp = () => useSyncExternalStore(watch, runsAsApp, () => true);

/** The browser can show its own install window right now. */
export const useCanPrompt = () => useSyncExternalStore(watch, () => offer !== null, () => false);

export async function promptInstall(): Promise<boolean> {
  const o = offer;
  if (!o) return false;
  offer = null; // it works only once
  const { outcome } = await o.prompt();
  tell();
  return outcome === "accepted";
}

export type InstallOn = "inapp" | "ipad" | "iphone" | "android" | "mac-safari" | "desktop";

/** Which way of installing to explain here. */
export function installOn(): InstallOn {
  const ua = navigator.userAgent;
  // browsers inside other apps can't install anything
  if (/KAKAOTALK|NAVER\(inapp|Instagram|FBAN|FBAV|Line\//i.test(ua)) return "inapp";
  if (/iPhone|iPod/.test(ua)) return "iphone";
  // iPadOS Safari introduces itself as a Mac, but Macs have no touch screen.
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ipad";
  if (/Android/.test(ua)) return "android";
  if (/Macintosh/.test(ua) && /Safari/.test(ua) && !/Chrome|Chromium|Edg|Firefox/.test(ua)) return "mac-safari";
  return "desktop";
}

/**
 * iPhone and iPad: where the button that starts it is on the screen, and which one.
 * Safari 26 on iPhone keeps 공유 behind the three lines left of the address at the bottom; before that it's in the middle
 * of the bottom bar. Chrome on iPhone has it left of the address at the top.
 */
export type AppleBrowser = "safari26" | "safari" | "chrome" | "top" | "other";

export function appleBrowser(): AppleBrowser {
  const ua = navigator.userAgent;
  if (installOn() === "ipad") return /FxiOS|EdgiOS|OPT\/|Whale/.test(ua) ? "other" : "top";
  if (/CriOS/.test(ua)) return "chrome";
  // (the system version in there is frozen: Safari's own tells)
  const safari = !/FxiOS|EdgiOS|OPT\/|Whale|SamsungBrowser|DuckDuckGo|GSA\//.test(ua) && /Version\/(\d+)[\d.]* .*Safari/.exec(ua);
  if (!safari) return "other";
  return Number(safari[1]) >= 26 ? "safari26" : "safari";
}

/** Inside KakaoTalk: its own way to open a page in the phone's browser. Null anywhere else. */
export const outOfKakao = (url: string) =>
  /KAKAOTALK/i.test(navigator.userAgent) ? `kakaotalk://web/openExternal?url=${encodeURIComponent(url)}` : null;
