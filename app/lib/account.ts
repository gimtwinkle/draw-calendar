import { useSyncExternalStore } from "react";
import { api, pathOf } from "./api";
import { L } from "./lang";
import { forgetSeen } from "./lastSeen";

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
  /** "private": only its owner ever sees it, and nobody can be invited (missing: not asked the server yet) */
  kind?: "private" | "shared";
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
  /** Kakao JavaScript key, when invitations can go out as a KakaoTalk message */
  kakaoJs?: string;
  /** the server can send notifications: its public key */
  pushKey?: string;
  /** one more schedule can be made (the server has a limit) */
  canMake?: boolean;
  error?: string;
  /** Written on this device while signed out and not in the account: how many days (or other things). */
  left?: number;
  /** ask about `left` (until answered once) */
  askLeft?: boolean;
  /** just signed in here, or joined a group: the name is looked at once */
  welcome?: boolean;
  /** back from Kakao/Google without being signed in */
  loginFailed?: boolean;
}

interface MeResponse {
  user: { id: string; email: string | null } | null;
  name?: string | null;
  calendars?: SharedCalendar[];
  providers?: string[];
  kakaoJs?: string;
  pushKey?: string;
  canMake?: boolean;
}

const LOCAL_ME = "draw-calendar:local-me";
const ME = "draw-calendar:me";
const NAME = "draw-calendar:name";
const ACTIVE = "draw-calendar:calendar";
const ASKED = "draw-calendar:left-asked";
/** the account as it was last, to start with while the server is asked again (the cookie is what lets anyone in) */
const LAST = "draw-calendar:last-account";
/** see AccountState.welcome */
const WELCOME = "draw-calendar:welcome";
/** the invitation being answered, to come back to if signing in loses its way */
const INVITE = "draw-calendar:invite";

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
  const name = activeCalendar()?.members.find((m) => m.userId === userId)?.name;
  return name && name !== "?" ? name : null; // "?": none chosen yet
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
  const url = new URL(window.location.href);
  const failed = url.searchParams.get("error");
  // from a notification: the schedule it was about
  const about = url.searchParams.get("cal");
  if (about) {
    localStorage.setItem(ACTIVE, about);
    url.searchParams.delete("cal");
    window.history.replaceState(window.history.state, "", url);
  }
  const invite = failed && url.pathname === "/" ? pendingInvite() : null;
  if (invite) {
    // This may only have been a second visit to the return address, already signed in: the invitation page finds out.
    window.location.replace(`/invite/${encodeURIComponent(invite)}?error=${encodeURIComponent(failed!)}`);
    return;
  }
  if (failed) {
    ["error", "error_description"].forEach((p) => url.searchParams.delete(p));
    window.history.replaceState(window.history.state, "", url);
    state = {
      ...state,
      loginFailed: true,
      error: failed === "access_denied" ? L("로그인을 취소했어요.", "Sign-in was cancelled.") : L(`로그인하지 못했어요. 다시 해 보세요. (${failed})`, `Couldn't sign in. Please try again. (${failed})`),
    };
  }
  if (!failed) {
    try {
      const last = JSON.parse(localStorage.getItem(LAST) ?? "null") as Partial<AccountState> | null;
      const active = localStorage.getItem(ACTIVE);
      if (last?.userId && last.calendars?.length && last.userId === localStorage.getItem(ME)) {
        const calendarId = last.calendars.find((c) => c.id === active)?.id ?? last.calendars[0].id;
        state = { ...state, ...last, calendars: last.calendars, calendarId, status: "ready" };
      }
    } catch {
      // nothing to start with
    }
  }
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
    localStorage.removeItem(LAST);
    localStorage.removeItem(WELCOME);
    forgetSeen();
    set({
      status: "signedOut",
      userId: undefined,
      email: undefined,
      calendars: [],
      calendarId: undefined,
      providers: me.providers,
      left: undefined,
      askLeft: false,
      welcome: false,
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
    let canMake = me.canMake;
    if (!calendars.some((c) => c.kind === "private")) {
      // Opened from an invitation: that brings the shared one, no need for an empty one besides.
      fresh = await makeStarters(window.location.pathname.startsWith("/invite/"));
      ({ calendars = [], canMake } = await api<MeResponse>("/me"));
    } else if (localName && !me.name) {
      calendars = (await api<MeResponse>("/me")).calendars ?? calendars; // shows the name just saved
    }
    if (calendars.length === 0) throw new Error(L("스케줄을 만들지 못했어요", "Couldn't make a schedule"));
    const saved = localStorage.getItem(ACTIVE);
    // Never picked one: the oldest. That's the private one for new accounts, and for people
    // from before private calendars the shared one they've been writing in.
    const calendarId = calendars.find((c) => c.id === saved)?.id ?? calendars[0].id;
    set({ status: "ready", userId: user.id, email, calendars, calendarId, providers: me.providers, kakaoJs: me.kakaoJs, pushKey: me.pushKey, canMake, error: undefined, loginFailed: false });
    if (!localStorage.getItem(LAST)?.includes(user.id)) localStorage.setItem(WELCOME, "1");
    localStorage.setItem(LAST, JSON.stringify({ userId: user.id, email, calendars, providers: me.providers, kakaoJs: me.kakaoJs, pushKey: me.pushKey, canMake }));
    // A name chosen while all this was loading: save it now.
    if (pendingName) {
      const n = pendingName;
      pendingName = null;
      await saveProfileName(n);
    }
    const { uploadLocalData, countLocalLeft } = await import("./remote");
    if (fresh) {
      await uploadLocalData(fresh, user.id, localStorage.getItem(LOCAL_ME));
      set({}); // pages reload their data
    }
    // The account already had a schedule (another device made it): this device's own pages are the user's call.
    const left = await countLocalLeft();
    set({ left, askLeft: left > 0 && !localStorage.getItem(ASKED), welcome: !!localStorage.getItem(WELCOME) });
  } catch (e) {
    set({ status: "ready", userId: user.id, email, error: errText(e), left: state.left ?? 0 });
  }
}

/** One calendar only for me and one to share: the server makes what's missing. The private one's id, for a new account. */
async function makeStarters(joining: boolean): Promise<string | null> {
  const { id } = await api<{ id: string | null }>("/calendars", {
    body: { ifNone: true, joining, name: L("우리 스케줄", "Our schedule"), privateName: L("나만의 캘린더", "My calendar") },
  });
  return id;
}

export function switchCalendar(id: string) {
  localStorage.setItem(ACTIVE, id);
  set({ calendarId: id });
}

/** Another schedule, for other people; it opens right away. */
export async function makeCalendar(name: string): Promise<void> {
  const { id } = await api<{ id: string }>("/calendars", { body: { name } });
  localStorage.setItem(ACTIVE, id);
  await refreshAccount();
}

export async function renameCalendar(id: string, name: string): Promise<void> {
  await api(`/calendars/${id}`, { method: "PUT", body: { name } });
  await refreshAccount();
}

/** Gone for everyone in it (whoever made it), or only for me. Another one opens. */
export async function removeCalendar(id: string, how: "delete" | "leave"): Promise<void> {
  if (how === "delete") await api(`/calendars/${id}`, { method: "DELETE" });
  else await api(`/calendars/${id}/leave`, { method: "POST" });
  localStorage.removeItem(ACTIVE);
  await refreshAccount();
}

// ---------- this device's own pages ----------

/** Add what was written on this device while signed out to the open schedule. */
export async function bringLocal(): Promise<void> {
  const s = account();
  const cal = activeCalendar();
  if (!cal || !s.userId) throw new Error(L("로그인이 필요해요", "Please sign in"));
  const { uploadLocalData } = await import("./remote");
  await uploadLocalData(cal.id, s.userId, localStorage.getItem(LOCAL_ME));
  set({ left: 0, askLeft: false });
}

/** Leave it on this device, and don't offer it again. */
export async function leaveLocal(): Promise<void> {
  const { leaveLocalData } = await import("./remote");
  await leaveLocalData();
  set({ left: 0, askLeft: false });
}

/** The name was looked at (or changed). */
export function endWelcome() {
  localStorage.removeItem(WELCOME);
  set({ welcome: false });
}

/** The question about `left`, or the account sheet that opened by itself, was closed. */
export function closeAsk() {
  if (state.askLeft) localStorage.setItem(ASKED, "1");
  if (state.askLeft || state.loginFailed) set({ askLeft: false, loginFailed: false, error: undefined });
}

// ---------- signing in ----------

export async function signInWith(provider: "kakao" | "google", returnTo = window.location.href) {
  const { url } = await api<{ url: string }>("/auth/sign-in/social", {
    body: { provider, callbackURL: pathOf(returnTo), errorCallbackURL: pathOf(returnTo) },
  });
  window.location.href = url;
}

export async function sendLoginLink(email: string, returnTo = window.location.href) {
  await api("/auth/sign-in/magic-link", { body: { email, callbackURL: pathOf(returnTo) } });
}

export async function signOut() {
  const { turnOffPush } = await import("./push");
  await turnOffPush().catch(() => {});
  await api("/auth/sign-out", { body: {} });
  localStorage.removeItem(ASKED);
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

/** A link that lets people into this one group. */
export async function createInviteLink(calendarId: string): Promise<string> {
  const { token } = await api<{ token: string }>(`/calendars/${calendarId}/invites`, { body: {} });
  return `${window.location.origin}/invite/${token}`;
}

export function rememberInvite(token: string) {
  localStorage.setItem(INVITE, JSON.stringify({ token, at: Date.now() }));
}

export function forgetInvite() {
  localStorage.removeItem(INVITE);
}

/** (only for as long as signing in may take) */
function pendingInvite(): string | null {
  try {
    const p = JSON.parse(localStorage.getItem(INVITE) ?? "null") as { token: string; at: number } | null;
    return p && Date.now() - p.at < 60 * 60 * 1000 ? p.token : null;
  } catch {
    return null;
  }
}

export async function acceptInvite(token: string): Promise<string> {
  let calendarId: string;
  try {
    ({ calendarId } = await api<{ calendarId: string }>(`/invites/${encodeURIComponent(token)}/accept`, { body: {} }));
  } catch (e) {
    // It brought no shared calendar after all: a new account gets its own.
    if (account().calendars.every((c) => c.kind === "private")) await makeStarters(false).then(refreshAccount, () => {});
    throw e;
  }
  localStorage.setItem(ACTIVE, calendarId);
  if (!account().calendars.some((c) => c.id === calendarId)) localStorage.setItem(WELCOME, "1");
  await refreshAccount();
  return calendarId;
}

export function errText(e: unknown): string {
  if (e && typeof e === "object" && "message" in e) return String((e as { message: unknown }).message);
  return String(e);
}
