import type { Env } from "./env";

/**
 * Web Push, by hand (WebCrypto only): the message is encrypted for one device (RFC 8291, aes128gcm)
 * and signed as this server (VAPID, RFC 8292). The browser maker's push service passes it on.
 */
export interface PushSub {
  endpoint: string;
  p256dh: string;
  auth: string;
}

const enc = new TextEncoder();

export const toB64 = (b: ArrayBuffer | Uint8Array): string =>
  btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

export function fromB64(s: string): Uint8Array {
  const raw = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

const join = (...parts: Uint8Array[]): Uint8Array => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
};

/** The push services of the browsers. Addresses come from people's devices, so nothing else is ever called. */
const SERVICES = [
  /^fcm\.googleapis\.com$/,
  /^(.+\.)?push\.apple\.com$/,
  /^(.+\.)?push\.services\.mozilla\.com$/,
  /^(.+\.)?notify\.windows\.com$/,
];

export function isPushService(endpoint: string, env: Env): boolean {
  try {
    const u = new URL(endpoint);
    if (env.PUSH_TEST_HOST && u.host === env.PUSH_TEST_HOST) return true;
    return u.protocol === "https:" && !u.port && SERVICES.some((s) => s.test(u.hostname));
  } catch {
    return false;
  }
}

async function hkdf(salt: Uint8Array, secret: Uint8Array, info: Uint8Array, bytes: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", secret, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, bytes * 8));
}

/** `own` and `salt` are made fresh for every message (given only when checking against the RFC's example). */
export async function encrypt(sub: PushSub, text: string, own?: CryptoKeyPair, salt = crypto.getRandomValues(new Uint8Array(16))) {
  const curve = { name: "ECDH", namedCurve: "P-256" };
  const pair = own ?? ((await crypto.subtle.generateKey(curve, true, ["deriveBits"])) as CryptoKeyPair);
  const mine = new Uint8Array((await crypto.subtle.exportKey("raw", pair.publicKey)) as ArrayBuffer);
  const theirs = fromB64(sub.p256dh);
  const theirKey = await crypto.subtle.importKey("raw", theirs, curve, false, []);
  // (workers-types calls this field $public)
  const dh = { name: "ECDH", public: theirKey } as unknown as SubtleCryptoDeriveKeyAlgorithm;
  const shared = new Uint8Array(await crypto.subtle.deriveBits(dh, pair.privateKey, 256));
  const ikm = await hkdf(fromB64(sub.auth), shared, join(enc.encode("WebPush: info\0"), theirs, mine), 32);
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const sealed = await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, join(enc.encode(text), new Uint8Array([2])));
  // header: salt, record size (4096), the length of our key, our key
  return join(salt, new Uint8Array([0, 0, 16, 0, mine.length]), mine, new Uint8Array(sealed));
}

async function vapid(endpoint: string, env: Env): Promise<string> {
  const pub = fromB64(env.VAPID_PUBLIC_KEY!);
  const jwk = { kty: "EC", crv: "P-256", d: env.VAPID_PRIVATE_KEY!, x: toB64(pub.slice(1, 33)), y: toB64(pub.slice(33)) };
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const part = (o: object) => toB64(enc.encode(JSON.stringify(o)));
  const claims = {
    aud: new URL(endpoint).origin,
    exp: Math.floor(Date.now() / 1000) + 12 * 3600,
    sub: "https://draw-calendar.whatev.workers.dev", // who to turn to if something is wrong with the messages
  };
  const head = `${part({ typ: "JWT", alg: "ES256" })}.${part(claims)}`;
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(head));
  return `vapid t=${head}.${toB64(sig)}, k=${env.VAPID_PUBLIC_KEY}`;
}

export const canPush = (env: Env) => !!(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY);

/** "gone": that device doesn't take messages any more (app removed, notifications switched off). */
export async function sendPush(env: Env, sub: PushSub, message: object): Promise<"sent" | "gone" | "failed"> {
  if (!isPushService(sub.endpoint, env)) return "gone";
  try {
    const res = await fetch(sub.endpoint, {
      method: "POST",
      headers: {
        Authorization: await vapid(sub.endpoint, env),
        "Content-Encoding": "aes128gcm",
        "Content-Type": "application/octet-stream",
        TTL: String(24 * 3600),
        Urgency: "normal",
      },
      body: await encrypt(sub, JSON.stringify(message)),
      redirect: "manual",
    });
    if (res.ok) return "sent";
    if (res.status === 404 || res.status === 410) return "gone";
    console.warn("push refused", new URL(sub.endpoint).host, res.status);
    return "failed";
  } catch (e) {
    console.warn("push failed", e);
    return "failed";
  }
}
