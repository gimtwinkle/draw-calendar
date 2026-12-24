/**
 * Calls to this app's own server (/api, a Cloudflare Worker). The login cookie goes
 * along automatically; the server checks who may read or write what.
 */
export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: init.method ?? (init.body === undefined ? "GET" : "POST"),
    headers: init.body === undefined ? undefined : { "Content-Type": "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    credentials: "same-origin",
  });
  const data = (await res.json().catch(() => null)) as (T & { error?: string; message?: string }) | null;
  if (!res.ok) throw new Error(data?.error ?? data?.message ?? `HTTP ${res.status}`);
  return data as T;
}

/** A page address as a path (the server only sends people back within this site). */
export function pathOf(href: string): string {
  const u = new URL(href, window.location.href);
  return u.pathname + u.search + u.hash;
}
