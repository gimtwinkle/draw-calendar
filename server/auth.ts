import { betterAuth } from "better-auth";
import { magicLink } from "better-auth/plugins";
import type { Env } from "./env";

/**
 * Sign-in: email login link, Kakao, Google. Accounts and sessions live in D1.
 * One instance per Worker isolate (the env object doesn't change inside one).
 */
const cache = new WeakMap<Env, ReturnType<typeof makeAuth>>();

export function auth(env: Env) {
  let a = cache.get(env);
  if (!a) cache.set(env, (a = makeAuth(env)));
  return a;
}

function makeAuth(env: Env) {
  const hosts = env.AUTH_HOSTS.split(",").map((h) => h.trim()).filter(Boolean);
  return betterAuth({
    database: env.DB,
    secret: env.BETTER_AUTH_SECRET,
    basePath: "/api/auth",
    // The address people use (localhost, the LAN address for the iPad, the deployed one).
    baseURL: { allowedHosts: hosts },
    session: {
      expiresIn: 60 * 60 * 24 * 60, // stay signed in for 60 days
      updateAge: 60 * 60 * 24,
    },
    // When a sign-in can't be matched to its start (its return address opened twice, or too late), Better Auth doesn't know
    // where the person was: the app takes them back there (lib/account.ts) instead of its own error page.
    onAPIError: { errorURL: "/" },
    account: { accountLinking: { enabled: true, trustedProviders: ["kakao", "google"] } },
    socialProviders: {
      ...(env.KAKAO_CLIENT_ID && {
        kakao: {
          clientId: env.KAKAO_CLIENT_ID,
          clientSecret: env.KAKAO_CLIENT_SECRET ?? "",
          // Ask only for what the Kakao app has switched on: asking for more (e.g. email) stops the login with an error.
          disableDefaultScope: true,
          // Kakao gives an email only to business apps: without one, use a stand-in address.
          mapProfileToUser: (p: { id: number | string; kakao_account?: { email?: string } }) =>
            p.kakao_account?.email ? {} : { email: `kakao-${p.id}@users.kakao.invalid` },
        },
      }),
      ...(env.GOOGLE_CLIENT_ID && {
        google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET ?? "" },
      }),
    },
    plugins: [
      magicLink({
        expiresIn: 60 * 15,
        sendMagicLink: async ({ email, url }) => sendLoginEmail(env, email, url),
      }),
    ],
  });
}

/** Login links can reach people: a mail service is set up, or this is development (they're printed). */
export const canEmail = (env: Env) => !!(env.RESEND_API_KEY && env.EMAIL_FROM) || !!env.NEXT_DEV_URL;

async function sendLoginEmail(env: Env, to: string, url: string) {
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) {
    if (!env.NEXT_DEV_URL) throw new Error("email login isn't set up");
    // Development: no mail service set up, so the link goes to the terminal.
    console.log(`\n[로그인 링크] ${to}\n${url}\n`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: env.EMAIL_FROM,
      to,
      subject: "whatev 로그인 링크 · Your sign-in link",
      html: `<p>아래 버튼을 누르면 로그인돼요. 15분 동안 쓸 수 있어요.<br>Press the button to sign in. It works for 15 minutes.</p>
<p><a href="${url}" style="display:inline-block;padding:12px 20px;background:#222;color:#fff;border-radius:10px;text-decoration:none">로그인하기 · Sign in</a></p>
<p style="color:#888;font-size:13px">직접 요청하지 않았다면 이 메일은 무시해도 괜찮아요.<br>If you didn't ask for this, you can ignore it.</p>`,
    }),
  });
  if (!res.ok) throw new Error(`login email failed: ${res.status} ${await res.text()}`);
}
