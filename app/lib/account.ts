import { useSyncExternalStore } from "react";
import { api, pathOf } from "./api";

/**
 * Who's signed in and which shared schedule is open.
 * Signed out (or no server running), everything stays on this device as before.
 */
export interface Member {
  userId: string;
  name: string;
  color: number;
}

export interface SharedCalendar {
  id: string;
  name: string;
  owner: string;
  /** "private": only its owner ever sees it; it can't be invited to */
  kind: "private" | "shared";
  members: Member[];
}

export interface AccountState {
  status: "off" | "loading" | "signedOut" | "ready";
  userId?: string;
  email?: string;
  calendars: SharedCalendar[];
  calendarId?: string;
  /** Sign-in methods the server has set up. */
  providers?: string[];
  error?: string;
}

interface MeResponse {
  user: { id: string; email: string | null } | null;
  name?: string | null;
  calendars?: SharedCalendar[];
  providers?: string[];
}

const LOCAL_ME = "draw-calendar:local-me";
const ME = "draw-calendar:me";
const NAME = "draw-calendar:name";
const ACTIVE = "draw-calendar:calendar";

let state: AccountState = { status: "loading", calendars: [] };
const SERVER: AccountState = { status: "off", calendars: [] };
const listeners = new Set<() => void>();
let started = false;
let pendingName: string | null = null;
let chain: Promise<void> = Promise.resolve();

function set(next: Partial<AccountState>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

export function subscribeAccount(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function account(): AccountState {
  start();
  return state;
}

export function useAccount(): AccountState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    account,
    () => SERVER,
  );
}

/** The schedule everything is read from and written to, when shared. */
export function activeCalendar(): SharedCalendar | null {
  const s = account();
  if (s.status !== "ready") return null;
  return s.calendars.find((c) => c.id === s.calendarId) ?? null;
}

/** Someone else writes in the open schedule too. Until then names stay out of sight. */
export function isShared(): boolean {
  return (activeCalendar()?.members.length ?? 0) > 1;
}

export function useIsShared(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    isShared,
    () => false,
  );
}

/** A member's display name in the open schedule. */
export function memberName(userId: string): string | null {
  return activeCalendar()?.members.find((m) => m.userId === userId)?.name ?? null;
}

/** Name tag color index of a member of the open schedule. */
export function memberColor(userId: string): number | null {
  return activeCalendar()?.members.find((m) => m.userId === userId)?.color ?? null;
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  // Coming back from a login link or Kakao/Google lands here with a fresh page,
  // so asking the server once is enough.
  void refreshAccount();
}

/** Ask the server again who's signed in (one at a time). */
export function refreshAccount(): Promise<void> {
  chain = chain.then(load, load);
  return chain;
}

async function fetchMe(): Promise<MeResponse | null> {
  try {
    return await api<MeResponse>("/me");
  } catch {
    return null;
  }
}

async function load() {
  const me = await fetchMe();
  if (!me) {
    // No server (e.g. only `next dev` running): stay on this device.
    if (state.status === "loading") set({ status: "off" });
    return;
  }
  const user = me.user;
  if (!user) {
    // Back to this device's own identity.
    const local = localStorage.getItem(LOCAL_ME);
    if (local) localStorage.setItem(ME, local);
    set({
      status: "signedOut",
      userId: undefined,
      email: undefined,
      calendars: [],
      calendarId: undefined,
      providers: me.providers,
    });
    return;
  }
  // Remember this device's identity once, then write as the account.
  const cur = localStorage.getItem(ME);
  if (cur && cur !== user.id && !localStorage.getItem(LOCAL_ME)) localStorage.setItem(LOCAL_ME, cur);
  localStorage.setItem(ME, user.id);
  const email = user.email ?? undefined;

  try {
    // Name: the account's, or the one chosen on this device.
    // the name may have been chosen under this device's id or already under the account's
    const localName =
      pendingName ??
      localStorage.getItem(`${NAME}:${user.id}`) ??
      localStorage.getItem(`${NAME}:${localStorage.getItem(LOCAL_ME)}`);
    pendingName = null;
    if (me.name) localStorage.setItem(`${NAME}:${user.id}`, me.name);
    else if (localName) {
      await api("/profile", { method: "PUT", body: { name: localName } });
      localStorage.setItem(`${NAME}:${user.id}`, localName);
    }

    let calendars = me.calendars ?? [];
    // A new account's private calendar, which takes in what was written on this device.
    let fresh: string | null = null;
    // Opened from an invite: that's the shared calendar, no need for an empty one besides.
    const joining = window.location.pathname.startsWith("/invite/");
    const has = (kind: SharedCalendar["kind"]) => calendars.some((c) => c.kind === kind);
    if (!has("private") || (!has("shared") && !joining)) {
      // Everyone has one of each; the server makes only what's missing.
      fresh = (await api<{ id: string | null }>("/calendars", { body: { joining } })).id;
      calendars = (await api<MeResponse>("/me")).calendars ?? [];
    } else if (localName && !me.name) {
      calendars = (await api<MeResponse>("/me")).calendars ?? calendars; // shows the name just saved
    }
    if (calendars.length === 0) throw new Error("스케줄을 만들지 못했어요");
    const saved = localStorage.getItem(ACTIVE);
    // Never picked one: the oldest. That's the private one for new accounts, and for
    // people from before private calendars the shared one they've been writing in.
    const calendarId = calendars.find((c) => c.id === saved)?.id ?? calendars[0].id;
    set({ status: "ready", userId: user.id, email, calendars, calendarId, providers: me.providers, error: undefined });
    // A name chosen while all this was loading: save it now.
    if (pendingName) {
      const n = pendingName;
      pendingName = null;
      await saveProfileName(n);
    }
    if (fresh) {
      const { uploadLocalData } = await import("./remote");
      await uploadLocalData(fresh, user.id, localStorage.getItem(LOCAL_ME));
      set({}); // pages reload their data
    }
  } catch (e) {
    set({ status: "ready", userId: user.id, email, error: errText(e) });
  }
}

export function switchCalendar(id: string) {
  localStorage.setItem(ACTIVE, id);
  set({ calendarId: id });
}

// ---------- signing in ----------

export async function signInWith(provider: "kakao" | "google", returnTo = window.location.href) {
  const { url } = await api<{ url: string }>("/auth/sign-in/social", {
    body: { provider, callbackURL: pathOf(returnTo) },
  });
  window.location.href = url;
}

export async function sendLoginLink(email: string, returnTo = window.location.href) {
  await api("/auth/sign-in/magic-link", { body: { email, callbackURL: pathOf(returnTo) } });
}

export async function signOut() {
  await api("/auth/sign-out", { body: {} });
  await refreshAccount();
}

/** Keep the account's name in step with the one chosen in the app. */
export async function saveProfileName(name: string) {
  const s = account();
  if (s.status === "loading") {
    pendingName = name; // the account is still being set up: it picks this up
    return;
  }
  if (s.status !== "ready" || !s.userId) return;
  await api("/profile", { method: "PUT", body: { name } });
  await refreshAccount();
}

// ---------- invites ----------

export async function createInviteLink(): Promise<string> {
  const s = account();
  const cal = activeCalendar();
  if (!cal || !s.userId) throw new Error("로그인이 필요해요");
  const { token } = await api<{ token: string }>(`/calendars/${cal.id}/invites`, { body: {} });
  return `${window.location.origin}/invite/${token}`;
}

export async function acceptInvite(token: string): Promise<string> {
  const { calendarId } = await api<{ calendarId: string }>(`/invites/${encodeURIComponent(token)}/accept`, { body: {} });
  localStorage.setItem(ACTIVE, calendarId);
  await refreshAccount();
  return calendarId;
}

export function errText(e: unknown): string {
  if (e && typeof e === "object" && "message" in e) return String((e as { message: unknown }).message);
  return String(e);
}
