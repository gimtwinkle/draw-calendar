import type { CalendarRoom } from "./room";

/** What the Worker gets from wrangler.jsonc (bindings, vars) and from secrets. */
export interface Env {
  DB: D1Database;
  ROOMS: DurableObjectNamespace<CalendarRoom>;

  /** Hosts allowed to sign in, comma separated (e.g. "localhost:3000,192.168.0.75:3000,*.workers.dev"). */
  AUTH_HOSTS: string;
  /** Long random string that signs sessions. Secret. */
  BETTER_AUTH_SECRET: string;

  KAKAO_CLIENT_ID?: string;
  KAKAO_CLIENT_SECRET?: string;
  /** Kakao JavaScript key (public): invitations go out as a KakaoTalk message. Without it: the phone's share window. */
  KAKAO_JS_KEY?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;

  /** Sends the email login links (resend.com). Without it there is no email login (in development the link is printed in the terminal). */
  RESEND_API_KEY?: string;
  /** Sender address for login emails, e.g. "손글씨 스케줄러 <login@example.com>". */
  EMAIL_FROM?: string;

  /** How many schedules one person can make for free (joining other people's is always free). Not set: up to MOST (server/api.ts). */
  FREE_SCHEDULES?: string;

  /** Notifications (Web Push): this server's key pair, base64url (`node scripts/push-keys.mjs`). Without them there are none. */
  VAPID_PUBLIC_KEY?: string;
  /** Secret. */
  VAPID_PRIVATE_KEY?: string;
  /** Tests only: a host that stands in for the browsers' push services. */
  PUSH_TEST_HOST?: string;

  /** Development only: where `next dev` runs, so this Worker can sit in front of it. */
  NEXT_DEV_URL?: string;
}
