import { useSyncExternalStore } from "react";
import { memberColor, saveProfileName, subscribeAccount } from "./account";
import { newId } from "./types";

const KEY = "draw-calendar:me";
const NAME_KEY = "draw-calendar:name";

/**
 * This device's author id. Until accounts and sync exist it lives in localStorage.
 * For testing shared pages, open any page with ?as=<name> to write as someone else
 * (that name is then also the display name).
 */
export function myId(): string {
  const as = new URLSearchParams(window.location.search).get("as");
  if (as) {
    localStorage.setItem(KEY, as);
    if (!localStorage.getItem(`${NAME_KEY}:${as}`)) localStorage.setItem(`${NAME_KEY}:${as}`, as);
  }
  let id = localStorage.getItem(KEY);
  if (!id) {
    id = newId();
    localStorage.setItem(KEY, id);
  }
  return id;
}

// ---------- display name ----------

const nameListeners = new Set<() => void>();

/** The name shown before every line this person writes; null until they choose one. */
export function myName(): string | null {
  return localStorage.getItem(`${NAME_KEY}:${myId()}`);
}

/** Shown right away. The promise is about the account (signed in, it keeps the name too): if that fails, the old name is back. */
export async function setMyName(name: string): Promise<void> {
  const key = `${NAME_KEY}:${myId()}`;
  const old = localStorage.getItem(key);
  const put = (n: string) => {
    localStorage.setItem(key, n);
    nameListeners.forEach((l) => l());
  };
  if (old === name.trim()) return;
  put(name.trim());
  try {
    await saveProfileName(name.trim());
  } catch (e) {
    if (old) put(old); // (a first name stays: the account gets it at the next start)
    throw e;
  }
}

export function useMyName(): string | null | undefined {
  return useSyncExternalStore(
    (l) => {
      nameListeners.add(l);
      const off = subscribeAccount(l); // signing in brings the account's name
      return () => {
        nameListeners.delete(l);
        off();
      };
    },
    myName,
    () => undefined, // not known on the server
  );
}

// ---------- colors ----------

/** Clearly different label colors; each person keeps the same one everywhere. */
const PALETTE = [
  "#e8590c", "#1c7ed6", "#2b8a3e", "#ae3ec9", "#d6336c",
  "#0c8599", "#f08c00", "#5f3dc4", "#c92a2a", "#364fc7",
];

export function authorColor(id: string): string {
  // In a shared schedule every member has their own color, never the same as another's.
  const c = memberColor(id);
  if (c !== null) return PALETTE[c % PALETTE.length];
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}
