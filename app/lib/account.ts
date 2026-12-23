import { useSyncExternalStore } from "react";
import { sb, supabaseConfigured } from "./supabase";

/**
 * Who's signed in and which shared schedule is open.
 * Signed out (or no server set up), everything stays on this device as before.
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
  members: Member[];
}

export interface AccountState {
  status: "off" | "loading" | "signedOut" | "ready";
  userId?: string;
  email?: string;
  calendars: SharedCalendar[];
  calendarId?: string;
  error?: string;
}

const LOCAL_ME = "draw-calendar:local-me";
const ME = "draw-calendar:me";
const NAME = "draw-calendar:name";
const ACTIVE = "draw-calendar:calendar";

let state: AccountState = { status: supabaseConfigured ? "loading" : "off", calendars: [] };
const SERVER: AccountState = { status: "off", calendars: [] };
const listeners = new Set<() => void>();
let started = false;
let pendingName: string | null = null;
let chain: Promise<void> = Promise.resolve();
let loadedFor: string | null | undefined = undefined;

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

/** Name tag color index of a member of the open schedule. */
export function memberColor(userId: string): number | null {
  return activeCalendar()?.members.find((m) => m.userId === userId)?.color ?? null;
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  const client = sb();
  if (!client) return;
  client.auth.onAuthStateChange((event, session) => {
    if (event === "TOKEN_REFRESHED") return;
    const user = session?.user ?? null;
    // Startup reports the same sign-in more than once: handle them one at a time and
    // skip repeats, or the first sign-in would make two schedules.
    // (Runs outside the auth callback, as Supabase advises.)
    window.setTimeout(() => {
      chain = chain.then(() => {
        if ((user?.id ?? null) === loadedFor && state.status !== "loading") return;
        loadedFor = user?.id ?? null;
        return load(user);
      });
    }, 0);
  });
}

async function load(user: { id: string; email?: string } | null) {
  const client = sb()!;
  if (!user) {
    // Back to this device's own identity.
    const local = localStorage.getItem(LOCAL_ME);
    if (local) localStorage.setItem(ME, local);
    set({ status: "signedOut", userId: undefined, email: undefined, calendars: [], calendarId: undefined });
    return;
  }
  // Remember this device's identity once, then write as the account.
  const cur = localStorage.getItem(ME);
  if (cur && cur !== user.id && !localStorage.getItem(LOCAL_ME)) localStorage.setItem(LOCAL_ME, cur);
  localStorage.setItem(ME, user.id);

  try {
    // Name: the account's, or the one chosen on this device.
    const { data: profile } = await client.from("profiles").select("name").eq("id", user.id).maybeSingle();
    // the name may have been chosen under this device's id or already under the account's
    const localName =
      pendingName ??
      localStorage.getItem(`${NAME}:${user.id}`) ??
      localStorage.getItem(`${NAME}:${localStorage.getItem(LOCAL_ME)}`);
    pendingName = null;
    if (profile?.name) localStorage.setItem(`${NAME}:${user.id}`, profile.name);
    else if (localName) {
      await client.from("profiles").upsert({ id: user.id, name: localName });
      localStorage.setItem(`${NAME}:${user.id}`, localName);
    }

    let calendars = await loadCalendars(user.id);
    let first = false;
    if (calendars.length === 0) {
      const { error } = await client.rpc("create_calendar", { cal_name: "우리 스케줄" });
      if (error) throw error;
      calendars = await loadCalendars(user.id);
      first = true;
    }
    const saved = localStorage.getItem(ACTIVE);
    const calendarId = calendars.find((c) => c.id === saved)?.id ?? calendars[0].id;
    set({ status: "ready", userId: user.id, email: user.email, calendars, calendarId, error: undefined });
    // A name chosen while all this was loading: save it now.
    if (pendingName) {
      const n = pendingName;
      pendingName = null;
      await saveProfileName(n);
    }
    if (first) {
      const { uploadLocalData } = await import("./remote");
      await uploadLocalData(calendarId, user.id, localStorage.getItem(LOCAL_ME));
      set({}); // pages reload their data
    }
  } catch (e) {
    set({ status: "ready", userId: user.id, email: user.email, error: errText(e) });
  }
}

async function loadCalendars(userId: string): Promise<SharedCalendar[]> {
  const client = sb()!;
  const { data: mine, error } = await client.from("members").select("calendar_id").eq("user_id", userId);
  if (error) throw error;
  const ids = (mine ?? []).map((m) => m.calendar_id as string);
  if (ids.length === 0) return [];
  const [{ data: cals }, { data: members }] = await Promise.all([
    client.from("calendars").select("id, name, owner").in("id", ids),
    client.from("members").select("calendar_id, user_id, color").in("calendar_id", ids),
  ]);
  const userIds = [...new Set((members ?? []).map((m) => m.user_id as string))];
  const { data: profiles } = await client.from("profiles").select("id, name").in("id", userIds);
  const nameOf = new Map((profiles ?? []).map((p) => [p.id as string, p.name as string]));
  return (cals ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    owner: c.owner,
    members: (members ?? [])
      .filter((m) => m.calendar_id === c.id)
      .map((m) => ({ userId: m.user_id, color: m.color, name: nameOf.get(m.user_id) ?? "?" })),
  }));
}

export async function refreshAccount() {
  const client = sb();
  if (!client) return;
  const { data } = await client.auth.getUser();
  await load(data.user ?? null);
}

export function switchCalendar(id: string) {
  localStorage.setItem(ACTIVE, id);
  set({ calendarId: id });
}

// ---------- signing in ----------

export async function signInWith(provider: "kakao" | "google", returnTo = window.location.href) {
  const { error } = await sb()!.auth.signInWithOAuth({ provider, options: { redirectTo: returnTo } });
  if (error) throw error;
}

export async function sendLoginLink(email: string, returnTo = window.location.href) {
  const { error } = await sb()!.auth.signInWithOtp({ email, options: { emailRedirectTo: returnTo } });
  if (error) throw error;
}

export async function signOut() {
  await sb()?.auth.signOut();
}

/** Keep the account's name in step with the one chosen in the app. */
export async function saveProfileName(name: string) {
  const s = account();
  if (s.status === "loading") {
    pendingName = name; // the account is still being set up: it picks this up
    return;
  }
  if (s.status !== "ready" || !s.userId) return;
  await sb()!.from("profiles").upsert({ id: s.userId, name });
  await refreshAccount();
}

// ---------- invites ----------

export async function createInviteLink(): Promise<string> {
  const s = account();
  const cal = activeCalendar();
  if (!cal || !s.userId) throw new Error("로그인이 필요해요");
  const { data, error } = await sb()!
    .from("invites")
    .insert({ calendar_id: cal.id, created_by: s.userId })
    .select("token")
    .single();
  if (error) throw error;
  return `${window.location.origin}/invite/${data.token}`;
}

export async function acceptInvite(token: string): Promise<string> {
  const { data, error } = await sb()!.rpc("accept_invite", { invite_token: token });
  if (error) throw error;
  localStorage.setItem(ACTIVE, data as string);
  await refreshAccount();
  return data as string;
}

export function errText(e: unknown): string {
  if (e && typeof e === "object" && "message" in e) return String((e as { message: unknown }).message);
  return String(e);
}
